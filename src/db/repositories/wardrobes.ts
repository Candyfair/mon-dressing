import { eq } from 'drizzle-orm';

import { settings, SETTINGS_ID, type Wardrobe, wardrobes } from '../schema';
import type { SyncDatabase } from '../types';
import { activeWardrobeId } from './settings';

/** The wardrobe the app shows (only `main` in v1). */
export function getActiveWardrobe(db: SyncDatabase): Wardrobe {
  const id = activeWardrobeId(db);
  const row = db.select().from(wardrobes).where(eq(wardrobes.id, id)).get();
  if (!row) {
    throw new Error(`Active wardrobe missing: ${id}`);
  }
  return row;
}

export interface WardrobeLocation {
  name: string;
  latitude: number;
  longitude: number;
}

// Searched by name, or found once from the phone's position.
export type LocationSource = 'search' | 'position';

/**
 * The city whose weather the wardrobe follows (SPEC §6.5), and where it
 * came from (« Lyon · position » in the Settings): saved together.
 */
export function setWardrobeLocation(
  db: SyncDatabase,
  wardrobeId: string,
  { name, latitude, longitude }: WardrobeLocation,
  source: LocationSource,
): void {
  db.transaction((tx) => {
    tx.update(wardrobes)
      .set({ cityName: name, latitude, longitude })
      .where(eq(wardrobes.id, wardrobeId))
      .run();
    tx.update(settings)
      .set({ useGeolocation: source === 'position' })
      .where(eq(settings.id, SETTINGS_ID))
      .run();
  });
}
