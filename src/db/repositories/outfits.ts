// Today's outfit: validation (« Je porte cette tenue »), its undo, the
// probable outfit kept as the evening safety net, and the evening sort
// (SPEC §7, §8.5). The wears and moves go through the lifecycle in the same
// transaction as the outfit rows.
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  lte,
  ne,
  notExists,
  sql,
  TransactionRollbackError,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';

import type { OutfitSelection } from '../../domain/engine';
import type { SortChoices } from '../../domain/eveningSort';
import type { LifecycleCommand } from '../../domain/lifecycle';
import { type LocalDate, localDate, zonedInstant } from '../../domain/time';
import { type DayContext, type OutfitStatus, SLOTS } from '../../domain/types';
import { garmentEvents, garments, outfitItems, outfits } from '../schema';
import type { SyncDatabase } from '../types';
import { type ApplyLifecycleResult, applyLifecycleIn, unwearCommand } from './garmentLifecycle';

interface OutfitDeps {
  now: Date;
  newId: () => string;
}

interface DayOutfit {
  wardrobeId: string;
  date: LocalDate;
  context: DayContext;
  selection: OutfitSelection;
}

export type DayValidation =
  { status: 'validated'; id: string; selection: OutfitSelection } | { status: 'none' };

export type ValidateOutfitResult = ApplyLifecycleResult | { ok: false; reason: 'alreadyValidated' };

export type UndoValidationResult =
  ApplyLifecycleResult | { ok: false; reason: 'notValidated' | 'alreadySorted' };

type OutfitRow = typeof outfits.$inferSelect;

function findOutfit(
  db: SyncDatabase,
  wardrobeId: string,
  date: LocalDate,
  status: OutfitStatus,
): OutfitRow | undefined {
  return db
    .select()
    .from(outfits)
    .where(
      and(eq(outfits.wardrobeId, wardrobeId), eq(outfits.date, date), eq(outfits.status, status)),
    )
    .get();
}

/** The pieces of an outfit row, by slot; a deleted garment leaves its slot empty. */
export function selectionOf(db: SyncDatabase, outfitId: string): OutfitSelection {
  const selection: OutfitSelection = {};
  for (const item of db
    .select()
    .from(outfitItems)
    .where(eq(outfitItems.outfitId, outfitId))
    .all()) {
    if (item.garmentId !== null) {
      selection[item.slot] = item.garmentId;
    }
  }
  return selection;
}

function garmentIds(selection: OutfitSelection): string[] {
  return SLOTS.flatMap((slot) => selection[slot] ?? []);
}

/**
 * Creates or updates the day's row of that status with the context snapshot
 * and replaces its items. Returns the row id.
 */
function writeOutfit(
  tx: SyncDatabase,
  { wardrobeId, date, context, selection }: DayOutfit,
  status: OutfitStatus,
  validatedAt: Date | null,
  { now, newId }: OutfitDeps,
): string {
  const snapshot = {
    activity: context.activity,
    commuteModes: [...context.commuteModes],
    occasion: context.occasion,
    validatedAt,
  };
  const existing = findOutfit(tx, wardrobeId, date, status);
  const id = existing?.id ?? newId();
  if (existing) {
    tx.update(outfits).set(snapshot).where(eq(outfits.id, id)).run();
  } else {
    tx.insert(outfits)
      .values({ id, wardrobeId, date, status, createdAt: now, ...snapshot })
      .run();
  }
  replaceItems(tx, id, selection);
  return id;
}

function replaceItems(tx: SyncDatabase, outfitId: string, selection: OutfitSelection): void {
  tx.delete(outfitItems).where(eq(outfitItems.outfitId, outfitId)).run();
  const items = SLOTS.flatMap((slot) => {
    const garmentId = selection[slot];
    return garmentId === undefined ? [] : [{ outfitId, slot, garmentId }];
  });
  if (items.length > 0) {
    tx.insert(outfitItems).values(items).run();
  }
}

/**
 * Runs `write` in a transaction and rolls everything back when the lifecycle
 * refuses an operation, so an outfit never exists without its wears.
 */
function withLifecycle<R extends { ok: boolean }>(
  db: SyncDatabase,
  write: (tx: SyncDatabase) => R,
): R {
  let refused: R | null = null;
  try {
    return db.transaction((tx) => {
      const result = write(tx);
      if (!result.ok) {
        refused = result;
        tx.rollback();
      }
      return result;
    });
  } catch (error) {
    if (error instanceof TransactionRollbackError && refused !== null) {
      return refused;
    }
    throw error;
  }
}

/** The day's validated outfit, frozen for the day (SPEC §7). */
export function todayOutfit(db: SyncDatabase, wardrobeId: string, date: LocalDate): DayValidation {
  const row = findOutfit(db, wardrobeId, date, 'validated');
  if (!row || row.validatedAt === null) {
    return { status: 'none' };
  }
  return { status: 'validated', id: row.id, selection: selectionOf(db, row.id) };
}

/**
 * « Je porte cette tenue »: writes the validated outfit and wears each of its
 * pieces (SPEC §8.2), all or nothing. After an undo, the day's row is reused.
 * Refused while the day is already validated, so a piece is never worn twice.
 */
export function validateOutfit(
  db: SyncDatabase,
  outfit: DayOutfit,
  deps: OutfitDeps,
): ValidateOutfitResult {
  return withLifecycle<ValidateOutfitResult>(db, (tx) => {
    if (todayOutfit(tx, outfit.wardrobeId, outfit.date).status === 'validated') {
      return { ok: false, reason: 'alreadyValidated' };
    }
    const id = writeOutfit(tx, outfit, 'validated', deps.now, deps);
    const command: LifecycleCommand = { type: 'wear', outfitId: id, source: 'today' };
    return applyLifecycleIn(
      tx,
      garmentIds(outfit.selection).map((garmentId) => ({ garmentId, command })),
      deps,
    );
  });
}

/**
 * Undoes today's validation (tapping the button again): takes back each wear
 * and clears `validatedAt`; the row and its items stay for the history.
 * Refused once the outfit has been sorted in the evening.
 */
export function undoValidation(
  db: SyncDatabase,
  wardrobeId: string,
  date: LocalDate,
  deps: OutfitDeps,
): UndoValidationResult {
  return withLifecycle<UndoValidationResult>(db, (tx) => {
    const row = findOutfit(tx, wardrobeId, date, 'validated');
    if (!row || row.validatedAt === null) {
      return { ok: false, reason: 'notValidated' };
    }
    if (row.sortedAt !== null) {
      return { ok: false, reason: 'alreadySorted' };
    }
    tx.update(outfits).set({ validatedAt: null }).where(eq(outfits.id, row.id)).run();
    return applyLifecycleIn(
      tx,
      garmentIds(selectionOf(tx, row.id)).map((garmentId) => ({
        garmentId,
        command: unwearCommand(tx, garmentId, row.id, 'today'),
      })),
      deps,
    );
  });
}

/**
 * The outfit shown when Today goes to the background (SPEC §8.5 safety net).
 * An incomplete outfit is kept too, and sorted on its pieces alone; `selection`
 * is null when the outfit has no piece: no sort will happen, so the day's
 * probable outfit is removed. Nothing changes once validated, nor once the
 * probable outfit is sorted: the day's sort is over.
 */
export function saveProbableOutfit(
  db: SyncDatabase,
  outfit: Omit<DayOutfit, 'selection'> & { selection: OutfitSelection | null },
  deps: OutfitDeps,
): void {
  db.transaction((tx) => {
    if (todayOutfit(tx, outfit.wardrobeId, outfit.date).status === 'validated') {
      return;
    }
    if (findOutfit(tx, outfit.wardrobeId, outfit.date, 'probable')?.sortedAt) {
      return;
    }
    const { selection } = outfit;
    if (selection === null) {
      tx.delete(outfits)
        .where(
          and(
            eq(outfits.wardrobeId, outfit.wardrobeId),
            eq(outfits.date, outfit.date),
            eq(outfits.status, 'probable'),
          ),
        )
        .run();
      return;
    }
    writeOutfit(tx, { ...outfit, selection }, 'probable', null, deps);
  });
}

/** The day's outfit for the evening sort: validated, else probable. */
export type DaySort =
  | { status: 'none' }
  | {
      status: 'validated' | 'probable';
      id: string;
      selection: OutfitSelection;
      sortedAt: Date | null;
    };

// The outfit the evening sort is about: the validated one, else the probable one.
function sortedOutfit(db: SyncDatabase, wardrobeId: string, date: LocalDate) {
  const validated = findOutfit(db, wardrobeId, date, 'validated');
  return validated && validated.validatedAt !== null
    ? validated
    : findOutfit(db, wardrobeId, date, 'probable');
}

export function daySort(db: SyncDatabase, wardrobeId: string, date: LocalDate): DaySort {
  const row = sortedOutfit(db, wardrobeId, date);
  if (!row) return { status: 'none' };
  return {
    status: row.status,
    id: row.id,
    selection: selectionOf(db, row.id),
    sortedAt: row.sortedAt,
  };
}

export interface FinishedSort {
  wardrobeId: string;
  date: LocalDate;
  // The outfit as shown at the end: a probable outfit's rows may have
  // changed, and a piece added in the evening may have joined it.
  selection: OutfitSelection;
  // A piece without a destination was not worn.
  choices: SortChoices;
}

export type FinishSortResult =
  ApplyLifecycleResult | { ok: false; reason: 'nothingToSort' | 'alreadySorted' };

/**
 * « Terminer le tri » (SPEC §8.5), all or nothing. The outfit keeps only the
 * pieces sorted, which were worn: a probable outfit becomes the day's
 * validated one and its pieces are worn; a validated piece left unsorted has
 * its wear taken back. Then each worn piece moves, and the day is sorted.
 */
export function finishSort(
  db: SyncDatabase,
  { wardrobeId, date, selection, choices }: FinishedSort,
  deps: OutfitDeps,
): FinishSortResult {
  return withLifecycle<FinishSortResult>(db, (tx) => {
    const day = sortedOutfit(tx, wardrobeId, date);
    if (!day) return { ok: false, reason: 'nothingToSort' };
    if (day.sortedAt !== null) return { ok: false, reason: 'alreadySorted' };

    const worn: OutfitSelection = {};
    for (const slot of SLOTS) {
      const garmentId = selection[slot];
      if (garmentId !== undefined && choices[garmentId] !== undefined) worn[slot] = garmentId;
    }
    const wornIds = garmentIds(worn);
    const wasWorn = day.status === 'validated' ? garmentIds(selectionOf(tx, day.id)) : [];

    let id = day.id;
    if (day.status === 'probable' && wornIds.length > 0) {
      const context: DayContext = {
        activity: day.activity,
        commuteModes: day.commuteModes,
        occasion: day.occasion,
      };
      id = writeOutfit(
        tx,
        { wardrobeId, date, context, selection: worn },
        'validated',
        deps.now,
        deps,
      );
      tx.delete(outfits).where(eq(outfits.id, day.id)).run();
    } else if (day.status === 'validated') {
      replaceItems(tx, id, worn);
    }

    const result = applyLifecycleIn(
      tx,
      [
        ...wasWorn
          .filter((garmentId) => !wornIds.includes(garmentId))
          .map((garmentId) => ({
            garmentId,
            command: unwearCommand(tx, garmentId, id, 'eveningSort'),
          })),
        ...wornIds
          .filter((garmentId) => !wasWorn.includes(garmentId))
          .map((garmentId) => ({
            garmentId,
            command: { type: 'wear', outfitId: id, source: 'eveningSort' } as const,
          })),
        ...wornIds.map((garmentId) => ({
          garmentId,
          command: { type: 'sort', to: choices[garmentId], outfitId: id } as const,
        })),
      ],
      deps,
    );
    if (!result.ok) return result;

    tx.update(outfits).set({ sortedAt: deps.now }).where(eq(outfits.id, id)).run();
    return { ok: true };
  });
}

/**
 * What each piece of a sorted outfit became, as it was at the sort: where it
 * stood once « Terminer le tri » was written. A piece moved later that evening
 * does not change the card (Candice, 28/11/2026).
 */
export function sortedChoices(db: SyncDatabase, outfitId: string, sortedAt: Date): SortChoices {
  return Object.fromEntries(
    garmentIds(selectionOf(db, outfitId)).map((garmentId) => {
      // The batch's moves share its time: the last one written wins.
      const move = db
        .select({ toLocation: garmentEvents.toLocation })
        .from(garmentEvents)
        .where(
          and(
            eq(garmentEvents.garmentId, garmentId),
            eq(garmentEvents.type, 'locationChanged'),
            lte(garmentEvents.occurredAt, sortedAt),
          ),
        )
        .orderBy(desc(garmentEvents.occurredAt), desc(sql`rowid`))
        .get();
      const where = move?.toLocation;
      return [garmentId, where === 'dirty' || where === 'airing' ? where : 'stored'];
    }),
  );
}

/**
 * « N lavages évités » (SPEC §8.5): pieces aired at an evening sort since the
 * start of the calendar month, in the wardrobe's time zone.
 */
export function washesAvoidedThisMonth(
  db: SyncDatabase,
  wardrobeId: string,
  now: Date,
  timeZone: string,
): number {
  const monthStart = zonedInstant(`${localDate(now, timeZone).slice(0, 8)}01`, '00:00', timeZone);
  // Shoes air between two wears, but are never washed: no wash avoided.
  const wardrobeGarments = db
    .select({ id: garments.id })
    .from(garments)
    .where(and(eq(garments.wardrobeId, wardrobeId), ne(garments.slot, 'shoes')));
  // A piece left unsorted goes back to the balcony with its `unworn`: not aired.
  const takenBack = alias(garmentEvents, 'takenBack');
  const returns = db
    .select({ id: takenBack.id })
    .from(takenBack)
    .where(
      and(
        eq(takenBack.type, 'unworn'),
        eq(takenBack.garmentId, garmentEvents.garmentId),
        eq(takenBack.outfitId, garmentEvents.outfitId),
        eq(takenBack.occurredAt, garmentEvents.occurredAt),
      ),
    );
  return db
    .select({ id: garmentEvents.id })
    .from(garmentEvents)
    .where(
      and(
        eq(garmentEvents.type, 'locationChanged'),
        eq(garmentEvents.source, 'eveningSort'),
        eq(garmentEvents.toLocation, 'airing'),
        gte(garmentEvents.occurredAt, monthStart),
        inArray(garmentEvents.garmentId, wardrobeGarments),
        notExists(returns),
      ),
    )
    .all().length;
}
