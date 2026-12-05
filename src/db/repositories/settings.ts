import { eq } from 'drizzle-orm';

import { garments, SETTINGS_ID, settings, type Settings } from '../schema';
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

// What the Settings screen changes. The other columns belong to the app
// (active wardrobe, onboarding and hint bookkeeping); `useGeolocation`, where
// the city came from, is saved with it (`setWardrobeLocation`).
export type EditableSettings = Pick<
  Settings,
  | 'commuteModes'
  | 'lunchOutingEnabled'
  | 'officeDepartureTime'
  | 'officeReturnTime'
  | 'outfitReadyTime'
  | 'eveningSortTime'
  | 'rotationPace'
  | 'airingEnabled'
  | 'dryingRackCountsAsStorage'
  | 'dryingDelayHours'
  | 'wardrobeBikeFilter'
  | 'morningNotification'
  | 'eveningSortNotification'
  | 'laundryDryNotification'
>;

// The four « Horaires » rows.
export type TimeSetting = keyof Pick<
  EditableSettings,
  'outfitReadyTime' | 'officeDepartureTime' | 'officeReturnTime' | 'eveningSortTime'
>;

/** Saves the settings given, leaving the others as they are. */
export function updateSettings(db: SyncDatabase, patch: Partial<EditableSettings>): void {
  // Drizzle refuses an update with nothing to set.
  if (Object.keys(patch).length === 0) return;
  db.update(settings).set(patch).where(eq(settings.id, SETTINGS_ID)).run();
}

/** The answer to « Aérer plutôt que laver ? » (SPEC §8.3), or the Settings switch. */
export function setAiringEnabled(db: SyncDatabase, enabled: boolean): void {
  updateSettings(db, { airingEnabled: enabled });
}

/** « Filtre Vélo au Dressing »: shows the « Vélo » filter on the Wardrobe. */
export function setWardrobeBikeFilter(db: SyncDatabase, on: boolean): void {
  updateSettings(db, { wardrobeBikeFilter: on });
}

/**
 * First launch (design spec 09): the onboarding shows until it is finished
 * or skipped, and never once the user has garments (an install restored
 * from a backup, or one from before the onboarding existed).
 */
export function onboardingNeeded(db: SyncDatabase): boolean {
  if (getSettings(db).onboardingCompletedAt !== null) return false;
  return db.select({ id: garments.id }).from(garments).limit(1).get() === undefined;
}

/** The end of the onboarding, finished or skipped: it never shows again. */
export function completeOnboarding(db: SyncDatabase, { now }: { now: Date }): void {
  db.update(settings).set({ onboardingCompletedAt: now }).where(eq(settings.id, SETTINGS_ID)).run();
}
