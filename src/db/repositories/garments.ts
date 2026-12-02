// Garment reads and writes outside the lifecycle columns
// (those go through garmentLifecycle.ts).
import { and, desc, eq, max } from 'drizzle-orm';

import { shownPhoto } from '../../domain/catalogue/photo';
import type { SubtypeKey } from '../../domain/catalogue/subtypes';
import type { CutoutOutcome, Usage } from '../../domain/types';

import { garments, garmentUsages } from '../schema';
import type { SyncDatabase } from '../types';

/** Records the end of a background cutout. */
export function setCutoutResult(
  db: SyncDatabase,
  garmentId: string,
  outcome: CutoutOutcome,
  { now }: { now: Date },
): void {
  db.update(garments)
    .set({
      cutoutStatus: outcome.status,
      photoCutoutPath: outcome.status === 'done' ? outcome.path : null,
      updatedAt: now,
    })
    .where(eq(garments.id, garmentId))
    .run();
}

/** Whether the garment is still there, e.g. after a background job. */
export function garmentExists(db: SyncDatabase, garmentId: string): boolean {
  return (
    db.select({ id: garments.id }).from(garments).where(eq(garments.id, garmentId)).get() !==
    undefined
  );
}

/** Garments whose cutout never finished, e.g. the app was closed meanwhile. */
export function pendingCutouts(db: SyncDatabase): { id: string; photoOriginalPath: string }[] {
  return db
    .select({ id: garments.id, photoOriginalPath: garments.photoOriginalPath })
    .from(garments)
    .where(eq(garments.cutoutStatus, 'pending'))
    .orderBy(garments.createdAt)
    .all();
}

/** When each drying piece of a wardrobe was put to dry (« Linge sec »). */
export function dryingSince(db: SyncDatabase, wardrobeId: string): Date[] {
  // Whole rows: the pre-commit guard on lifecycle columns reads a
  // selection of that one column as a write.
  return db
    .select()
    .from(garments)
    .where(and(eq(garments.wardrobeId, wardrobeId), eq(garments.location, 'drying')))
    .all()
    .map((garment) => garment.locationSince);
}

/** The last distinct types added to a wardrobe, most recent first. */
export function recentSubtypes(db: SyncDatabase, wardrobeId: string, limit: number): SubtypeKey[] {
  return db
    .select({ subtype: garments.subtype, lastAdded: max(garments.createdAt) })
    .from(garments)
    .where(eq(garments.wardrobeId, wardrobeId))
    .groupBy(garments.subtype)
    .orderBy(desc(max(garments.createdAt)))
    .limit(limit)
    .all()
    .map((row) => row.subtype);
}

/** What the user says about a garment, outside its type and photo (SPEC §4.2). */
export interface GarmentDetails {
  isFavorite: boolean;
  statementPiece: boolean;
  usages: readonly Usage[];
}

export function getGarmentDetails(db: SyncDatabase, garmentId: string): GarmentDetails {
  const row = db
    .select({ isFavorite: garments.isFavorite, statementPiece: garments.statementPiece })
    .from(garments)
    .where(eq(garments.id, garmentId))
    .get();
  if (!row) {
    throw new Error(`Garment missing: ${garmentId}`);
  }
  const usages = db
    .select({ usage: garmentUsages.usage })
    .from(garmentUsages)
    .where(eq(garmentUsages.garmentId, garmentId))
    .all()
    .map((usage) => usage.usage);
  return { ...row, usages };
}

/** Replaces the favourite and statement flags and the usages, in one transaction. */
export function setGarmentDetails(
  db: SyncDatabase,
  garmentId: string,
  { isFavorite, statementPiece, usages }: GarmentDetails,
  { now }: { now: Date },
): void {
  db.transaction((tx) => {
    tx.update(garments)
      .set({ isFavorite, statementPiece, updatedAt: now })
      .where(eq(garments.id, garmentId))
      .run();
    tx.delete(garmentUsages).where(eq(garmentUsages.garmentId, garmentId)).run();
    if (usages.length > 0) {
      tx.insert(garmentUsages)
        .values(usages.map((usage) => ({ garmentId, usage })))
        .run();
    }
  });
}

/** Sets or removes the favourite mark only (the statuses fan, SPEC §9.1). */
export function setFavorite(
  db: SyncDatabase,
  garmentId: string,
  isFavorite: boolean,
  { now }: { now: Date },
): void {
  db.update(garments).set({ isFavorite, updatedAt: now }).where(eq(garments.id, garmentId)).run();
}

/** Photo, type and name of each garment of a wardrobe, for thumbnails. */
export function garmentThumbnails(
  db: SyncDatabase,
  wardrobeId: string,
): { id: string; name: string | null; subtype: SubtypeKey; photoPath: string }[] {
  return db
    .select({
      id: garments.id,
      name: garments.name,
      subtype: garments.subtype,
      photoOriginalPath: garments.photoOriginalPath,
      photoCutoutPath: garments.photoCutoutPath,
      useCutout: garments.useCutout,
    })
    .from(garments)
    .where(eq(garments.wardrobeId, wardrobeId))
    .all()
    .map(({ id, name, subtype, ...photos }) => ({
      id,
      name,
      subtype,
      photoPath: shownPhoto(photos),
    }));
}
