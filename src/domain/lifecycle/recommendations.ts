import type { SortDestination } from './commands';
import type { Slot } from '../types';
import type { LifecycleGarment } from './types';

const HOUR_MS = 60 * 60 * 1000;

// Worn against the skin: without airing, they go to the laundry.
const SKIN_SLOTS: readonly Slot[] = ['top', 'onePiece'];

/**
 * "Ports avant lavage" (SPEC §8.2): at the limit a piece goes to the laundry
 * and the engine stops proposing it. Null = no limit (shoes).
 */
export function hasReachedWearLimit(wearCount: number, maxWears: number | null): boolean {
  return maxWears !== null && wearCount >= maxWears;
}

/**
 * Option highlighted in the evening sort (SPEC §8.5): airing until the wear
 * limit is reached, dirty after; shoes are put away. The user stays free.
 * Without the airing option, a piece under its limit is put away, except
 * tops and one-pieces, worn against the skin: dirty (Candice, 28/11/2026).
 */
export function recommendSort(
  garment: Pick<LifecycleGarment, 'slot' | 'wearCount'>,
  maxWears: number,
  airingEnabled: boolean,
): SortDestination {
  if (garment.slot === 'shoes') {
    return 'stored';
  }
  if (hasReachedWearLimit(garment.wearCount, maxWears)) {
    return 'dirty';
  }
  if (airingEnabled) {
    return 'airing';
  }
  return SKIN_SLOTS.includes(garment.slot) ? 'dirty' : 'stored';
}

/** When a piece put to dry at `locationSince` is dry (SPEC §8.4). */
export function dryAt(locationSince: Date, dryingDelayHours: number): Date {
  return new Date(locationSince.getTime() + dryingDelayHours * HOUR_MS);
}

/** Whether a drying piece moves to the drying rack on its own (SPEC §8.4). */
export function isDryDue(
  garment: Pick<LifecycleGarment, 'location' | 'locationSince'>,
  now: Date,
  dryingDelayHours: number,
): boolean {
  return (
    garment.location === 'drying' &&
    now.getTime() >= dryAt(garment.locationSince, dryingDelayHours).getTime()
  );
}
