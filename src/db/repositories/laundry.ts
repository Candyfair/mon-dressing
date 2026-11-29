// What the Laundry shows (SPEC §9.4): the pieces somewhere in the cycle.
// Read only; the Laundry's actions go through garmentLifecycle.ts.
import { and, eq, inArray, or } from 'drizzle-orm';

import { shownPhoto } from '../../domain/catalogue/photo';
import type { Location } from '../../domain/types';

import { type Garment, garments } from '../schema';
import type { SyncDatabase } from '../types';

// The lifecycle columns are read, never set: the row is passed through.
export type LaundryGarment = Pick<
  Garment,
  'id' | 'name' | 'subtype' | 'location' | 'locationSince' | 'toIron'
> & { photoPath: string };

const IN_CYCLE: readonly Location[] = ['dirty', 'drying', 'onDryingRack'];

/** Garments of a wardrobe in the laundry cycle or to iron, oldest move first. */
export function loadLaundryGarments(db: SyncDatabase, wardrobeId: string): LaundryGarment[] {
  return db
    .select()
    .from(garments)
    .where(
      and(
        eq(garments.wardrobeId, wardrobeId),
        or(inArray(garments.location, IN_CYCLE), eq(garments.toIron, true)),
      ),
    )
    .orderBy(garments.locationSince, garments.createdAt)
    .all()
    .map((row) => ({ ...row, photoPath: shownPhoto(row) }));
}
