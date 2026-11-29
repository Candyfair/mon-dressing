// What the Wardrobe shows (SPEC §9.5): every piece of a wardrobe, with what
// its carousel, grid and filters need. Read only; the statuses fan writes
// through garmentLifecycle.ts and garments.ts.
import { and, eq, inArray } from 'drizzle-orm';

import { shownPhoto } from '../../domain/catalogue/photo';

import { type Garment, garments, garmentUsages } from '../schema';
import type { SyncDatabase } from '../types';

// The lifecycle columns are read, never set: the row is passed through.
export type WardrobeGarment = Pick<
  Garment,
  | 'id'
  | 'name'
  | 'slot'
  | 'subtype'
  | 'statementPiece'
  | 'isFavorite'
  | 'wearCount'
  | 'location'
  | 'toIron'
> & {
  photoPath: string;
  // Tagged « Sport » (the « Sport » filter: tagged pieces only, Candice 29/11).
  sport: boolean;
};

/**
 * Every garment of a wardrobe, in the order they were added: a piece keeps
 * its place (« 12 / 38 ») as others join after it.
 */
export function loadWardrobeGarments(db: SyncDatabase, wardrobeId: string): WardrobeGarment[] {
  const rows = db
    .select()
    .from(garments)
    .where(eq(garments.wardrobeId, wardrobeId))
    .orderBy(garments.createdAt, garments.id)
    .all();
  if (rows.length === 0) return [];
  const sporty = new Set(
    db
      .select({ garmentId: garmentUsages.garmentId })
      .from(garmentUsages)
      .where(
        and(
          inArray(
            garmentUsages.garmentId,
            rows.map((row) => row.id),
          ),
          eq(garmentUsages.usage, 'activity.sport'),
        ),
      )
      .all()
      .map((row) => row.garmentId),
  );
  return rows.map(
    ({
      id,
      name,
      slot,
      subtype,
      statementPiece,
      isFavorite,
      wearCount,
      location,
      toIron,
      photoCutoutPath,
      photoOriginalPath,
      useCutout,
    }) => ({
      id,
      name,
      slot,
      subtype,
      statementPiece,
      isFavorite,
      wearCount,
      location,
      toIron,
      photoPath: shownPhoto({ photoCutoutPath, photoOriginalPath, useCutout }),
      sport: sporty.has(id),
    }),
  );
}
