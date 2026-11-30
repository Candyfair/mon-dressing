import { eq } from 'drizzle-orm';

import { SETTINGS_ID, settings, type Settings } from '../schema';
import type { SyncDatabase } from '../types';

/** The wardrobe new garments go to. The settings row exists once the database is ready. */
export function activeWardrobeId(db: SyncDatabase): string {
  const row = db
    .select({ id: settings.activeWardrobeId })
    .from(settings)
    .where(eq(settings.id, SETTINGS_ID))
    .get();
  if (!row) {
    throw new Error('Settings row missing: ensureDefaults has not run');
  }
  return row.id;
}

/** The settings row; it exists once the database is ready. */
export function getSettings(db: SyncDatabase): Settings {
  const row = db.select().from(settings).where(eq(settings.id, SETTINGS_ID)).get();
  if (!row) {
    throw new Error('Settings row missing: ensureDefaults has not run');
  }
  return row;
}

/** The answer to « Aérer plutôt que laver ? » (SPEC §8.3), or the Settings switch. */
export function setAiringEnabled(db: SyncDatabase, enabled: boolean): void {
  db.update(settings).set({ airingEnabled: enabled }).where(eq(settings.id, SETTINGS_ID)).run();
}

/** « Filtre Vélo au Dressing »: shows the « Vélo » filter on the Wardrobe. */
export function setWardrobeBikeFilter(db: SyncDatabase, on: boolean): void {
  db.update(settings).set({ wardrobeBikeFilter: on }).where(eq(settings.id, SETTINGS_ID)).run();
}
