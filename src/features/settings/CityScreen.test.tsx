import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import '../../i18n';
import { zonedInstant } from '../../domain/time';
import { buildForecast } from '../../domain/weather/__fixtures__/buildForecast';
import { useForecast } from '../weather/useForecast';
import { CityScreen } from './CityScreen';
import { useSettingsData } from './useSettingsData';

jest.mock('./SettingsPage', () => ({
  SettingsPage: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('./useSettingsData', () => ({ useSettingsData: jest.fn() }));
jest.mock('../weather/useForecast', () => ({ useForecast: jest.fn() }));
jest.mock('../weather/position', () => ({ locateCity: jest.fn() }));
jest.mock('../weather/geocoding', () => ({ searchCities: jest.fn() }));
jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: undefined, isError: false, isSuccess: false }),
}));

const PARIS = 'Europe/Paris';

function renderCity({ byPosition }: { byPosition: boolean }) {
  jest.mocked(useSettingsData).mockReturnValue({
    settings: { useGeolocation: byPosition },
    wardrobe: { cityName: 'Lyon', latitude: 45.76, longitude: 4.84, timeZone: PARIS },
    setCity: jest.fn(),
  } as unknown as ReturnType<typeof useSettingsData>);
  return render(<CityScreen />);
}

beforeEach(() => {
  jest.useFakeTimers({ now: zonedInstant('2026-10-27', '08:40', PARIS) });
  jest.mocked(useForecast).mockReturnValue({ data: undefined } as ReturnType<typeof useForecast>);
});
afterEach(() => jest.useRealTimers());

describe('CityScreen', () => {
  it('says how the city was chosen', async () => {
    await renderCity({ byPosition: true });
    expect(screen.getByText('Choisie avec votre position')).toBeOnTheScreen();
    await renderCity({ byPosition: false });
    expect(screen.getByText('Choisie par recherche')).toBeOnTheScreen();
  });

  it('shows no weather line while the forecast is unknown', async () => {
    await renderCity({ byPosition: false });
    expect(screen.queryByText(/Météo actuelle/)).toBeNull();
  });

  it("shows the current hour's temperature and sky", async () => {
    const forecast = buildForecast({
      date: '2026-10-27',
      felt: 0,
      temperature: (hour) => 5 + hour / 2,
      weatherCode: 61,
    });
    jest.mocked(useForecast).mockReturnValue({ data: forecast } as ReturnType<typeof useForecast>);
    await renderCity({ byPosition: false });
    expect(screen.getByText('Météo actuelle : 9°, pluie fine')).toBeOnTheScreen();
  });
});
