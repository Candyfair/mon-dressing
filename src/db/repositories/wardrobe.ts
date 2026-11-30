// What the Wardrobe shows (SPEC §9.5): every piece of a wardrobe, with what
// its carousel, grid and filters need. Read only; the statuses fan writes
// through garmentLifecycle.ts and garments.ts.
import { and, eq, inArray } from 'drizzle-orm';

import { shownPhoto } from '../../domain/catalogue/photo';
import type { Usage } from '../../domain/types';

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
  // Tagged « Vélo » (the « Vélo » filter, the same way, Candice 30/11).
  bike: boolean;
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
  const tagged = db
    .select({ garmentId: garmentUsages.garmentId, usage: garmentUsages.usage })
    .from(garmentUsages)
    .where(
      and(
        inArray(
          garmentUsages.garmentId,
          rows.map((row) => row.id),
        ),
        inArray(garmentUsages.usage, ['activity.sport', 'commute.bike']),
      ),
    )
    .all();
  const taggedWith = (usage: Usage) =>
    new Set(tagged.filter((row) => row.usage === usage).map((row) => row.garmentId));
  const sporty = taggedWith('activity.sport');
  const forBike = taggedWith('commute.bike');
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
      bike: forBike.has(id),
    }),
  );
}
