import {
  enableNetworkProviderAsync,
  getCurrentPositionAsync,
  getLastKnownPositionAsync,
  type LocationGeocodedAddress,
  type LocationObject,
  requestForegroundPermissionsAsync,
  reverseGeocodeAsync,
} from 'expo-location';

import { locateCity } from './position';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  enableNetworkProviderAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
}));

type Permission = Awaited<ReturnType<typeof requestForegroundPermissionsAsync>>;
const permission = (granted: boolean) => ({ granted }) as Permission;
const at = (latitude: number, longitude: number) =>
  ({ coords: { latitude, longitude } }) as LocationObject;
const address = (parts: Partial<LocationGeocodedAddress>) => [parts as LocationGeocodedAddress];

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  jest.mocked(requestForegroundPermissionsAsync).mockResolvedValue(permission(true));
  jest.mocked(enableNetworkProviderAsync).mockResolvedValue(undefined);
  jest.mocked(getLastKnownPositionAsync).mockResolvedValue(null);
  jest.mocked(getCurrentPositionAsync).mockResolvedValue(at(45.764043, 4.835659));
  jest
    .mocked(reverseGeocodeAsync)
    .mockResolvedValue(address({ city: 'Lyon', region: 'Auvergne-Rhône-Alpes' }));
});

describe('locateCity', () => {
  it('names the city from the position rounded to about 1 km', async () => {
    expect(await locateCity()).toEqual({
      status: 'found',
      city: { name: 'Lyon', region: 'Auvergne-Rhône-Alpes', latitude: 45.76, longitude: 4.84 },
    });
    // The precise position never leaves the phone, even to name the city.
    expect(reverseGeocodeAsync).toHaveBeenCalledWith({ latitude: 45.76, longitude: 4.84 });
  });

  it('takes a recent position without waiting for a new one', async () => {
    jest.mocked(getLastKnownPositionAsync).mockResolvedValue(at(48.8566, 2.3522));
    expect(await locateCity()).toMatchObject({ city: { latitude: 48.86, longitude: 2.35 } });
    expect(getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('still tries when the phone’s network location stays off', async () => {
    jest.mocked(enableNetworkProviderAsync).mockRejectedValue(new Error('declined'));
    expect(await locateCity()).toMatchObject({ status: 'found' });
  });

  it('reads no position once refused', async () => {
    jest.mocked(requestForegroundPermissionsAsync).mockResolvedValue(permission(false));
    expect(await locateCity()).toEqual({ status: 'refused' });
    expect(getLastKnownPositionAsync).not.toHaveBeenCalled();
  });

  it('names a village from what the phone knows of it', async () => {
    jest
      .mocked(reverseGeocodeAsync)
      .mockResolvedValue(address({ city: null, district: null, subregion: 'Rhône' }));
    expect(await locateCity()).toMatchObject({ city: { name: 'Rhône', region: '' } });
  });

  it('finds nothing without a city name', async () => {
    jest.mocked(reverseGeocodeAsync).mockResolvedValue([]);
    expect(await locateCity()).toEqual({ status: 'notFound' });
  });

  it('finds nothing without a fix', async () => {
    jest.mocked(getCurrentPositionAsync).mockRejectedValue(new Error('off'));
    expect(await locateCity()).toEqual({ status: 'notFound' });
  });

  it('finds nothing when the permission cannot be asked', async () => {
    jest.mocked(requestForegroundPermissionsAsync).mockRejectedValue(new Error('no activity'));
    expect(await locateCity()).toEqual({ status: 'notFound' });
  });

  describe('without an answer', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('gives up after 15 s for the position and its city together', async () => {
      // The position comes after 10 s, the city never.
      jest
        .mocked(getCurrentPositionAsync)
        .mockReturnValue(
          new Promise((resolve) => setTimeout(() => resolve(at(45.764043, 4.835659)), 10_000)),
        );
      jest.mocked(reverseGeocodeAsync).mockReturnValue(new Promise(() => undefined));
      const result = locateCity();
      await jest.advanceTimersByTimeAsync(15_000);
      expect(await result).toEqual({ status: 'notFound' });
    });
  });
});
