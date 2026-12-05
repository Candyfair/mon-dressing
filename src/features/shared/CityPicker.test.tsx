import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import '../../i18n';
import { type City, searchCities } from '../weather/geocoding';
import { locateCity, type PositionResult } from '../weather/position';
import { CityPicker } from './CityPicker';

const LYON: City = { name: 'Lyon', region: 'Rhône', latitude: 45.76, longitude: 4.84 };
const PARIS: City = { name: 'Paris', region: 'Île-de-France', latitude: 48.86, longitude: 2.35 };

jest.mock('../weather/position', () => ({ locateCity: jest.fn() }));
jest.mock('../weather/geocoding', () => ({ searchCities: jest.fn() }));

function renderPicker(onChoose: jest.Mock) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <CityPicker onChoose={onChoose} />
    </QueryClientProvider>,
  );
}

let answer: (result: PositionResult) => void;
beforeEach(() => {
  jest.mocked(locateCity).mockReset();
  jest.mocked(locateCity).mockImplementation(
    () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  );
});

const usePosition = () =>
  fireEvent.press(screen.getByRole('button', { name: 'Utiliser ma position' }));

describe('CityPicker', () => {
  it('asks for the position only when touched, then chooses its city', async () => {
    const onChoose = jest.fn();
    await renderPicker(onChoose);
    expect(locateCity).not.toHaveBeenCalled();
    await usePosition();
    expect(screen.getByRole('button', { name: 'Recherche de votre position…' })).toBeDisabled();
    await act(async () => answer({ status: 'found', city: LYON }));
    expect(onChoose).toHaveBeenCalledWith(LYON, 'position');
  });

  it('says why when refused or not found, and can be tried again', async () => {
    const onChoose = jest.fn();
    await renderPicker(onChoose);
    await usePosition();
    await act(async () => answer({ status: 'refused' }));
    expect(screen.getByText(/^Position refusée/)).toBeOnTheScreen();
    await usePosition();
    expect(screen.queryByText(/^Position refusée/)).toBeNull();
    await act(async () => answer({ status: 'notFound' }));
    expect(screen.getByText(/^Position introuvable/)).toBeOnTheScreen();
    expect(onChoose).not.toHaveBeenCalled();
  });

  it('drops a late position once a city was searched', async () => {
    const onChoose = jest.fn();
    await renderPicker(onChoose);
    await usePosition();
    jest.mocked(searchCities).mockResolvedValue([PARIS]);
    await fireEvent.changeText(screen.getByLabelText('Rechercher une ville'), 'Paris');
    await fireEvent.press(await screen.findByRole('button', { name: 'Paris, Île-de-France' }));
    await act(async () => answer({ status: 'found', city: LYON }));
    expect(onChoose.mock.calls).toEqual([[PARIS, 'search']]);
  });

  it('drops a late position once the screen is left', async () => {
    const onChoose = jest.fn();
    const { unmount } = await renderPicker(onChoose);
    await usePosition();
    await unmount();
    await act(async () => answer({ status: 'found', city: LYON }));
    expect(onChoose).not.toHaveBeenCalled();
  });
});
