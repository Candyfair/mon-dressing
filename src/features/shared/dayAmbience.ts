import { useSyncExternalStore } from 'react';

import type { Ambience } from '../../domain/weather/ambience';

// The day's ambience, as the tabs layout computed it: the screens over the
// tabs (Settings) draw the same background without computing the day's
// weather again.
let ambience: Ambience | null = null;
const listeners = new Set<() => void>();

/** Set by the tabs layout when the day's weather changes. */
export function publishDayAmbience(next: Ambience | null): void {
  if (next === ambience) return;
  ambience = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The last ambience the tabs layout published. */
export function useDayAmbience(): Ambience | null {
  return useSyncExternalStore(subscribe, () => ambience);
}
