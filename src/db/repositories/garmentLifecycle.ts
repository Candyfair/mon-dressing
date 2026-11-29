// Single writer of the lifecycle columns (CLAUDE.md §3.6): the values come
// from src/domain/lifecycle/ as branded patches and are written together with
// their garmentEvents rows in one transaction.
import { and, desc, eq, inArray, lt } from 'drizzle-orm';

import { getSubtype, type SubtypeKey } from '../../domain/catalogue/subtypes';
import {
  initialLifecycle,
  isDryDue,
  type LifecycleCommand,
  type LifecycleEventDraft,
  type LifecycleGarment,
  type LifecyclePatch,
  transition,
  wearBroughtBack,
  type WearRestore,
} from '../../domain/lifecycle';
import type { NewGarmentCutout, Usage } from '../../domain/types';
import { garmentEvents, garments, garmentUsages } from '../schema';
import { getSettings } from './settings';
import type { SyncDatabase } from '../types';

/** What the add flow decides. Lifecycle columns are not part of it. */
export interface NewGarmentDraft {
  // Chosen by the caller: the photo paths contain it.
  id: string;
  wardrobeId: string;
  subtype: SubtypeKey;
  isFavorite: boolean;
  statementPiece: boolean;
  needsIroning: boolean;
  usages: readonly Usage[];
  photoOriginalPath: string;
  // The burst flow always inserts `pending` and records the outcome once the
  // row exists. `done` and `failed` are for garments that arrive with their
  // cutout settled (demo wardrobe in S10, import in S11).
  cutout: NewGarmentCutout;
}

/**
 * Creates a garment in its initial lifecycle state, with its usages, in one
 * transaction. No event is written: a creation is not a change of location.
 */
export function insertGarment(
  db: SyncDatabase,
  { cutout, usages, ...draft }: NewGarmentDraft,
  { now }: { now: Date },
): void {
  db.transaction((tx) => {
    tx.insert(garments)
      .values({
        ...draft,
        ...initialLifecycle(now),
        slot: getSubtype(draft.subtype).slot,
        cutoutStatus: cutout.status,
        photoCutoutPath: cutout.status === 'done' ? cutout.path : null,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    const distinctUsages = [...new Set(usages)];
    if (distinctUsages.length > 0) {
      tx.insert(garmentUsages)
        .values(distinctUsages.map((usage) => ({ garmentId: draft.id, usage })))
        .run();
    }
  });
}

export interface LifecycleOperation {
  garmentId: string;
  command: LifecycleCommand;
}

export type ApplyLifecycleResult =
  { ok: true } | { ok: false; reason: 'notAllowed' | 'notFound'; operation: LifecycleOperation };

interface LifecycleDeps {
  now: Date;
  newId: () => string;
}

/**
 * Applies the operations in order, all or nothing: if one is not allowed,
 * nothing is written. A garment can take several commands (wear, then sort).
 * An operation that changes nothing is skipped.
 */
export function applyLifecycle(
  db: SyncDatabase,
  operations: readonly LifecycleOperation[],
  deps: LifecycleDeps,
): ApplyLifecycleResult {
  return db.transaction((tx) => applyLifecycleIn(tx, operations, deps));
}

/**
 * Same as applyLifecycle, inside a transaction the caller already holds (an
 * outfit written together with its wears). On a refusal nothing of the batch
 * is written; rolling back the caller's own writes is up to the caller.
 */
export function applyLifecycleIn(
  tx: SyncDatabase,
  operations: readonly LifecycleOperation[],
  { now, newId }: LifecycleDeps,
): ApplyLifecycleResult {
  const ids = [...new Set(operations.map((operation) => operation.garmentId))];
  const current = new Map<string, LifecycleGarment>(
    tx
      .select()
      .from(garments)
      .where(inArray(garments.id, ids))
      .all()
      .map((row) => [row.id, row]),
  );

  // Compute every transition before writing anything.
  const writes: { garmentId: string; patch: LifecyclePatch; events: LifecycleEventDraft[] }[] = [];
  for (const operation of operations) {
    const garment = current.get(operation.garmentId);
    if (!garment) {
      return { ok: false, reason: 'notFound', operation };
    }
    const result = transition(garment, operation.command, now);
    if (!result.ok) {
      if (result.reason === 'unchanged') {
        continue;
      }
      return { ok: false, reason: result.reason, operation };
    }
    current.set(garment.id, { ...garment, ...result.patch });
    writes.push({ garmentId: garment.id, patch: result.patch, events: result.events });
  }

  for (const { garmentId, patch, events } of writes) {
    tx.update(garments)
      .set({ ...patch, updatedAt: now })
      .where(eq(garments.id, garmentId))
      .run();
    if (events.length > 0) {
      tx.insert(garmentEvents)
        .values(events.map((event) => ({ ...event, id: newId(), garmentId, occurredAt: now })))
        .run();
    }
  }
  return { ok: true };
}

/**
 * Where taking back the wear of `outfitId` returns the garment (SPEC §8.4):
 * the place the wear took it from, since the date it got there. Null when
 * the wear did not move it, or when it moved again since (it stays where it
 * was put). Read only; the lifecycle module decides.
 */
export function wearRestore(
  tx: SyncDatabase,
  garmentId: string,
  outfitId: string,
): WearRestore | null {
  const moves = tx
    .select()
    .from(garmentEvents)
    .where(and(eq(garmentEvents.garmentId, garmentId), eq(garmentEvents.type, 'locationChanged')))
    .orderBy(desc(garmentEvents.occurredAt))
    .limit(2)
    .all();
  const [last, beforeLast] = moves;
  // A move written in the same batch after the wear (an evening sort) is
  // later, even at the same time.
  if (last === undefined || beforeLast?.occurredAt.getTime() === last.occurredAt.getTime()) {
    return null;
  }
  const from = last.fromLocation;
  if (from === null || !wearBroughtBack(from, last.toLocation) || last.outfitId !== outfitId) {
    return null;
  }
  const worn = tx
    .select({ id: garmentEvents.id })
    .from(garmentEvents)
    .where(
      and(
        eq(garmentEvents.garmentId, garmentId),
        eq(garmentEvents.type, 'worn'),
        eq(garmentEvents.outfitId, outfitId),
        eq(garmentEvents.occurredAt, last.occurredAt),
      ),
    )
    .get();
  if (!worn) return null;

  // It got there with the move before; a garment created there has none. A
  // move that undid an earlier wear (paired with its `unworn`) only gave back
  // an older date: the arrival is the move before it.
  const takenBack = new Set(
    tx
      .select({ occurredAt: garmentEvents.occurredAt })
      .from(garmentEvents)
      .where(and(eq(garmentEvents.garmentId, garmentId), eq(garmentEvents.type, 'unworn')))
      .all()
      .map((event) => event.occurredAt.getTime()),
  );
  const arrival = tx
    .select({ occurredAt: garmentEvents.occurredAt })
    .from(garmentEvents)
    .where(
      and(
        eq(garmentEvents.garmentId, garmentId),
        eq(garmentEvents.type, 'locationChanged'),
        eq(garmentEvents.toLocation, from),
        lt(garmentEvents.occurredAt, last.occurredAt),
      ),
    )
    .orderBy(desc(garmentEvents.occurredAt))
    .all()
    .find((move) => !takenBack.has(move.occurredAt.getTime()));
  if (arrival) return { place: from, arrivedAt: arrival.occurredAt };
  const garment = tx
    .select({ createdAt: garments.createdAt })
    .from(garments)
    .where(eq(garments.id, garmentId))
    .get();
  return garment ? { place: from, arrivedAt: garment.createdAt } : null;
}

/** Takes back the wear of `outfitId`, returning the garment where the wear took it from. */
export function unwearCommand(
  tx: SyncDatabase,
  garmentId: string,
  outfitId: string,
  source: 'today' | 'eveningSort',
): LifecycleCommand {
  return { type: 'unwear', outfitId, source, restore: wearRestore(tx, garmentId, outfitId) };
}

/**
 * Moves the pieces dry by now to the drying rack (SPEC §8.4: automatic after
 * `dryingDelayHours`), in one transaction. Called when the app starts and
 * whenever Today or the Laundry is shown, before reading the garments.
 */
export function settleDrying(db: SyncDatabase, deps: LifecycleDeps): void {
  const { dryingDelayHours } = getSettings(db);
  const due = db
    .select()
    .from(garments)
    .where(eq(garments.location, 'drying'))
    .all()
    .filter((garment) => isDryDue(garment, deps.now, dryingDelayHours));
  if (due.length === 0) return;
  applyLifecycle(
    db,
    due.map((garment) => ({
      garmentId: garment.id,
      command: { type: 'markDry', source: 'automatic' } as const,
    })),
    deps,
  );
}
