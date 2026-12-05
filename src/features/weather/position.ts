// The phone's position, for the weather only (SPEC §6.5): read once, when
// « Utiliser ma position » is touched; approximate, and rounded before it is
// saved or sent. The phone's own service names the city.
import {
  Accuracy,
  enableNetworkProviderAsync,
  getCurrentPositionAsync,
  getLastKnownPositionAsync,
  requestForegroundPermissionsAsync,
  reverseGeocodeAsync,
} from 'expo-location';

import type { City } from './geocoding';
import type { Coordinates } from './openMeteo';

export type PositionResult =
  { status: 'found'; city: City } | { status: 'refused' } | { status: 'notFound' };

// A recent position is enough for the weather, and comes at once.
const RECENT_MS = 15 * 60 * 1000;
// Without a fix (indoors, no network), the phone may never answer.
const TIMEOUT_MS = 15_000;

/** About 1 km: the weather needs no more. */
export function roundCoordinates({ latitude, longitude }: Coordinates): Coordinates {
  return { latitude: roundDegrees(latitude), longitude: roundDegrees(longitude) };
}

function roundDegrees(degrees: number): number {
  return Math.round(degrees * 100) / 100;
}

/** « Utiliser ma position »: asks for the permission, then finds the city. */
export async function locateCity(): Promise<PositionResult> {
  const { granted } = await requestForegroundPermissionsAsync();
  if (!granted) return { status: 'refused' };
  // Android finds an approximate position through the network only: if that
  // is off, the phone offers to turn it on. Declined, a recent position may
  // still do. Before the search, whose time limit must not run meanwhile.
  await enableNetworkProviderAsync().catch(() => undefined);
  return findCity();
}

async function findCity(): Promise<PositionResult> {
  try {
    const coordinates = roundCoordinates(await withTimeout(currentCoordinates()));
    const [address] = await withTimeout(reverseGeocodeAsync(coordinates));
    // A village may have no city of its own in the phone's service.
    const name = address?.city ?? address?.district ?? address?.subregion;
    if (!name) return { status: 'notFound' };
    return { status: 'found', city: { ...coordinates, name, region: address.region ?? '' } };
  } catch (error) {
    // Location turned off, no fix or no network.
    console.warn('Position not found', error);
    return { status: 'notFound' };
  }
}

async function currentCoordinates(): Promise<Coordinates> {
  const recent = await getLastKnownPositionAsync({ maxAge: RECENT_MS });
  const position =
    recent ??
    (await getCurrentPositionAsync({
      accuracy: Accuracy.Balanced,
      // `locateCity` already asked to turn the network location on.
      mayShowUserSettingsDialog: false,
    }));
  return position.coords;
}

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Position: no answer')), TIMEOUT_MS);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
