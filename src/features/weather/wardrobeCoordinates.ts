import type { Wardrobe } from '../../db/schema';
import type { Coordinates } from './openMeteo';

/** Where a wardrobe's weather is read; null until its city is chosen. */
export function wardrobeCoordinates(
  wardrobe: Pick<Wardrobe, 'latitude' | 'longitude'>,
): Coordinates | null {
  return wardrobe.latitude !== null && wardrobe.longitude !== null
    ? { latitude: wardrobe.latitude, longitude: wardrobe.longitude }
    : null;
}
