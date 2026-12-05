// The garment sheet (design spec 08): what it shows and what it changes. The
// lifecycle columns are only read here; their writes go through
// garmentLifecycle.ts (DATA_MODEL.md §4).
import { eq } from 'drizzle-orm';

import { canNeedIroning, getSubtype, type SubtypeKey } from '../../domain/catalogue/subtypes';
import { fitsSlot } from '../../domain/lifecycle';
import type { Usage } from '../../domain/types';

import { type Garment, garments, garmentUsages } from '../schema';
import type { SyncDatabase } from '../types';

// What the sheet shows. The lifecycle columns are read, never set.
const SHEET_FIELDS = [
  'id',
  'name',
  'subtype',
  'slot',
  'wearCount',
  'location',
  'toIron',
  'isFavorite',
  'statementPiece',
  'needsIroning',
  'photoOriginalPath',
  'photoCutoutPath',
  'cutoutStatus',
  'useCutout',
] as const satisfies readonly (keyof Garment)[];

export type GarmentSheetData = Pick<Garment, (typeof SHEET_FIELDS)[number]> & {
  usages: readonly Usage[];
};

/** The garment as its sheet shows it; null once it has been deleted. */
export function getGarmentSheet(db: SyncDatabase, garmentId: string): GarmentSheetData | null {
  // The whole row, then the sheet's fields: naming the lifecycle columns in a
  // select would read as writing them (scripts/check-lifecycle-writes.js).
  const row = db.select().from(garments).where(eq(garments.id, garmentId)).get();
  if (!row) {
    return null;
  }
  const usages = db
    .select({ usage: garmentUsages.usage })
    .from(garmentUsages)
    .where(eq(garmentUsages.garmentId, garmentId))
    .all()
    .map(({ usage }) => usage);
  return { ...pick(row, SHEET_FIELDS), usages };
}

function pick<T, K extends keyof T>(source: T, keys: readonly K[]): Pick<T, K> {
  const picked = {} as Pick<T, K>;
  for (const key of keys) picked[key] = source[key];
  return picked;
}

/** The toggles of the sheet and the photo shown (SPEC §10.3). */
export type GarmentFlags = Partial<
  Pick<GarmentSheetData, 'isFavorite' | 'statementPiece' | 'needsIroning' | 'useCutout'>
>;

export function setGarmentFlags(
  db: SyncDatabase,
  garmentId: string,
  flags: GarmentFlags,
  { now }: { now: Date },
): void {
  db.transaction((tx) => {
    const row = tx.select().from(garments).where(eq(garments.id, garmentId)).get();
    if (!row) return;
    const { needsIroning, ...others } = flags;
    tx.update(garments)
      .set({
        ...others,
        ...(needsIroning !== undefined && {
          needsIroning: needsIroning && canNeedIroning(row.slot),
        }),
        updatedAt: now,
      })
      .where(eq(garments.id, garmentId))
      .run();
  });
}

/** Replaces the usages; none = every case (SPEC §4.3). */
export function setGarmentUsages(
  db: SyncDatabase,
  garmentId: string,
  usages: readonly Usage[],
  { now }: { now: Date },
): void {
  db.transaction((tx) => {
    tx.delete(garmentUsages).where(eq(garmentUsages.garmentId, garmentId)).run();
    if (usages.length > 0) {
      tx.insert(garmentUsages)
        .values(usages.map((usage) => ({ garmentId, usage })))
        .run();
    }
    tx.update(garments).set({ updatedAt: now }).where(eq(garments.id, garmentId)).run();
  });
}

/**
 * Changes the type, and the slot with it (Candice, 29/11: every type is
 * offered). A piece in the laundry or to iron cannot become shoes; shoes are
 * never ironed. Returns whether the type was written.
 */
export function setGarmentType(
  db: SyncDatabase,
  garmentId: string,
  subtype: SubtypeKey,
  { now }: { now: Date },
): boolean {
  const { slot } = getSubtype(subtype);
  return db.transaction((tx) => {
    const row = tx.select().from(garments).where(eq(garments.id, garmentId)).get();
    if (!row || !fitsSlot(slot, row)) {
      return false;
    }
    tx.update(garments)
      .set({
        subtype,
        slot,
        updatedAt: now,
        ...(!canNeedIroning(slot) && { needsIroning: false }),
      })
      .where(eq(garments.id, garmentId))
      .run();
    return true;
  });
}

/** Starts the cutout again (« Réessayer », SPEC §10.3). */
export function retryCutout(db: SyncDatabase, garmentId: string, { now }: { now: Date }): void {
  db.update(garments)
    .set({ cutoutStatus: 'pending', photoCutoutPath: null, updatedAt: now })
    .where(eq(garments.id, garmentId))
    .run();
}

/** A piece's stored photos, as relative paths. */
export interface PhotoPaths {
  photoOriginalPath: string;
  photoCutoutPath: string | null;
}

/**
 * The piece's photos after a quarter turn (« Pivoter la photo »). Written
 * only if the piece still has the photos that were turned and no cutout is
 * running: a « Réessayer » or a deletion during the turn wins. Returns
 * whether the paths were written.
 */
export function setGarmentPhotoPaths(
  db: SyncDatabase,
  garmentId: string,
  { from, to }: { from: PhotoPaths; to: PhotoPaths },
  { now }: { now: Date },
): boolean {
  return db.transaction((tx) => {
    const row = tx.select().from(garments).where(eq(garments.id, garmentId)).get();
    if (
      !row ||
      row.cutoutStatus === 'pending' ||
      row.photoOriginalPath !== from.photoOriginalPath ||
      row.photoCutoutPath !== from.photoCutoutPath
    ) {
      return false;
    }
    tx.update(garments)
      .set({ ...to, updatedAt: now })
      .where(eq(garments.id, garmentId))
      .run();
    return true;
  });
}

/**
 * Deletes a garment for good (Candice, 29/11): its usages and history go by
 * cascade, past outfits keep their slot without it. Its photos are the
 * caller's to delete.
 */
export function deleteGarment(db: SyncDatabase, garmentId: string): void {
  db.delete(garments).where(eq(garments.id, garmentId)).run();
}
