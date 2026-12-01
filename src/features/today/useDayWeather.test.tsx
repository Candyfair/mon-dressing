import { act, renderHook } from '@testing-library/react-native';

import { dayProgram } from '../../db/repositories/program';
import { bumpSettingsRevision } from '../shared/settingsRevision';
import { useDayWeather } from './useDayWeather';

jest.mock('../../db/client', () => ({ db: {} }));
jest.mock('../../db/repositories/program', () => ({ dayProgram: jest.fn() }));
jest.mock('../../db/repositories/settings', () => ({
  getSettings: () => ({ commuteModes: ['bike'] }),
}));
jest.mock('../../db/repositories/wardrobes', () => ({
  getActiveWardrobe: () => ({ id: 'w', timeZone: 'Europe/Paris', latitude: null, longitude: null }),
}));
jest.mock('../weather/useForecast', () => ({ useForecast: () => ({ data: undefined }) }));
jest.mock('../../domain/engine', () => ({
  ...jest.requireActual('../../domain/engine'),
  planWeather: () => ({ lines: null }),
}));

describe('useDayWeather', () => {
  it("follows today's program change once it is written (SPEC §5.3)", async () => {
    jest.mocked(dayProgram).mockReturnValue({ weekdayActivity: 'office', override: null });
    const { result } = await renderHook(() => useDayWeather());
    expect(result.current.context).toEqual({
      activity: 'office',
      commuteModes: ['bike'],
      occasion: 'everyday',
    });
    expect(result.current.programChanged).toBe(false);

    jest.mocked(dayProgram).mockReturnValue({
      weekdayActivity: 'office',
      override: { activity: 'remote', commuteModes: null, occasion: 'festive' },
    });
    await act(() => bumpSettingsRevision());
    expect(result.current.context).toEqual({
      activity: 'remote',
      commuteModes: [],
      occasion: 'festive',
    });
    expect(result.current.programChanged).toBe(true);
  });
});
