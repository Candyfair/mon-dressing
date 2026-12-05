import { router } from 'expo-router';

import { getActiveWardrobe, setWardrobeLocation } from '../../db/repositories/wardrobes';
import { bumpSettingsRevision } from '../shared/settingsRevision';
import { DEFAULT_CITY, finishOnboarding } from './finishOnboarding';
import { endOnboarding } from './onboardingGate';

jest.mock('expo-router', () => ({ router: { replace: jest.fn(), push: jest.fn() } }));
jest.mock('../../db/client', () => ({ db: {} }));
jest.mock('../../db/repositories/wardrobes', () => ({
  getActiveWardrobe: jest.fn(),
  setWardrobeLocation: jest.fn(),
}));
jest.mock('./onboardingGate', () => ({ endOnboarding: jest.fn() }));
jest.mock('../shared/settingsRevision', () => ({ bumpSettingsRevision: jest.fn() }));

function wardrobe(cityName: string | null) {
  jest
    .mocked(getActiveWardrobe)
    .mockReturnValue({ id: 'w', cityName } as ReturnType<typeof getActiveWardrobe>);
}

beforeEach(() => jest.clearAllMocks());

describe('finishOnboarding', () => {
  it('skipped before the city: Paris, then Today', () => {
    wardrobe(null);
    finishOnboarding('today');
    expect(setWardrobeLocation).toHaveBeenCalledWith(
      expect.anything(),
      'w',
      DEFAULT_CITY,
      'search',
    );
    expect(endOnboarding).toHaveBeenCalled();
    expect(bumpSettingsRevision).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('keeps the city chosen, and opens the burst add over Today', () => {
    wardrobe('Lyon');
    finishOnboarding('burstAdd');
    expect(setWardrobeLocation).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(router.push).toHaveBeenCalledWith('/add');
  });
});
