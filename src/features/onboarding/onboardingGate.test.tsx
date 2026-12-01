import { act, renderHook } from '@testing-library/react-native';

import { completeOnboarding, onboardingNeeded } from '../../db/repositories/settings';
import { endOnboarding, useOnboardingNeeded } from './onboardingGate';

jest.mock('../../db/client', () => ({ db: {} }));
jest.mock('../../db/repositories/settings', () => ({
  onboardingNeeded: jest.fn(() => true),
  completeOnboarding: jest.fn(),
}));

describe('useOnboardingNeeded', () => {
  it('reads the database once, then follows the end of the onboarding', async () => {
    const first = await renderHook(() => useOnboardingNeeded());
    const second = await renderHook(() => useOnboardingNeeded());
    expect(first.result.current).toBe(true);
    expect(second.result.current).toBe(true);
    expect(onboardingNeeded).toHaveBeenCalledTimes(1);

    const now = new Date('2026-12-01T08:00:00.000Z');
    await act(() => endOnboarding({ now }));
    expect(completeOnboarding).toHaveBeenCalledWith(expect.anything(), { now });
    expect(first.result.current).toBe(false);
    expect(second.result.current).toBe(false);
  });
});
