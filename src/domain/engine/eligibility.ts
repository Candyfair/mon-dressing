import { hasReachedWearLimit } from '../lifecycle';
import type { EngineGarment, EngineSettings } from './types';

/**
 * SPEC §8.1, DATA_MODEL §2: not to iron, and stored, airing on the balcony,
 * or on the drying rack when the rack counts as storage. An aired piece is
 * worn again at once, with its balcony badge (Candice, 28/11/2026).
 */
export function isAvailable(
  garment: Pick<EngineGarment, 'location' | 'toIron'>,
  settings: Pick<EngineSettings, 'dryingRackCountsAsStorage'>,
): boolean {
  if (garment.toIron) {
    return false;
  }
  switch (garment.location) {
    case 'stored':
    case 'airing':
      return true;
    case 'onDryingRack':
      return settings.dryingRackCountsAsStorage;
    case 'dirty':
    case 'drying':
      return false;
    default: {
      const exhaustive: never = garment.location;
      throw new Error(`Unexpected garment location ${String(exhaustive)}`);
    }
  }
}

/** Under its type's wear limit (SPEC §8.2), the same rule as the evening sort. */
export function isWithinWearLimit(garment: EngineGarment): boolean {
  return !hasReachedWearLimit(garment.wearCount, garment.maxWears);
}
