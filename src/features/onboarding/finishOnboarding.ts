import { router } from 'expo-router';

import { bumpSettingsRevision } from '../shared/settingsRevision';
import { endOnboarding } from './onboardingGate';

/**
 * Ends the onboarding, finished or skipped: it never shows again, and the
 * app opens on Today (its guided state) or straight on the burst add.
 */
export function finishOnboarding(then: 'today' | 'burstAdd'): void {
  endOnboarding({ now: new Date() });
  // The city, week and commutes chosen: what read them follows.
  bumpSettingsRevision();
  router.replace('/');
  // Over Today, where closing it goes back to.
  if (then === 'burstAdd') router.push('/add');
}
