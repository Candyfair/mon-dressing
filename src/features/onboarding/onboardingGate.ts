import { useSyncExternalStore } from 'react';

import { db } from '../../db/client';
import { completeOnboarding, onboardingNeeded } from '../../db/repositories/settings';

// Whether the app opens on the onboarding. Read from the database once, the
// first time it is asked, then only changed by its end: what shows it (the
// tabs layout) re-renders then, wherever it sits in the navigation.
let needed: boolean | null = null;
const listeners = new Set<() => void>();

function current(): boolean {
  needed ??= onboardingNeeded(db);
  return needed;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True on a first launch, until the onboarding is finished or skipped. */
export function useOnboardingNeeded(): boolean {
  return useSyncExternalStore(subscribe, current);
}

/** Saves the end of the onboarding: it never shows again. */
export function endOnboarding({ now }: { now: Date }): void {
  completeOnboarding(db, { now });
  needed = false;
  listeners.forEach((listener) => listener());
}
