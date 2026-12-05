import { router } from 'expo-router';

import { db } from '../../db/client';
import { getActiveWardrobe, setWardrobeLocation } from '../../db/repositories/wardrobes';
import { bumpSettingsRevision } from '../shared/settingsRevision';
import { endOnboarding } from './onboardingGate';

// The city when the onboarding is skipped before one is chosen (Candice,
// 01/12/2026): Today has a weather, changed in the Settings.
export const DEFAULT_CITY = { name: 'Paris', latitude: 48.8566, longitude: 2.3522 };

/**
 * Ends the onboarding, finished or skipped: it never shows again, and the
 * app opens on Today (its guided state) or straight on the burst add.
 */
export function finishOnboarding(then: 'today' | 'burstAdd'): void {
  const wardrobe = getActiveWardrobe(db);
  // Not found from the position: no « · position » in the Settings.
  if (wardrobe.cityName === null) setWardrobeLocation(db, wardrobe.id, DEFAULT_CITY, 'search');
  endOnboarding({ now: new Date() });
  // The city, week and commutes chosen: what read them follows.
  bumpSettingsRevision();
  router.replace('/');
  // Over Today, where closing it goes back to.
  if (then === 'burstAdd') router.push('/add');
}
