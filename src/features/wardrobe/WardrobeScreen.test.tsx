import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import '../../i18n';
import { applyLifecycle } from '../../db/repositories/garmentLifecycle';
import { setFavorite } from '../../db/repositories/garments';
import { loadWardrobeGarments, type WardrobeGarment } from '../../db/repositories/wardrobe';
import { RadialMenuProvider } from '../../ui/RadialMenuProvider';
import { WardrobeScreen } from './WardrobeScreen';

jest.mock(
  'react-native-reanimated',
  () => jest.requireActual('../../test/animationMocks').reanimated,
);
jest.mock('react-native-worklets', () => jest.requireActual('../../test/animationMocks').worklets);
jest.mock('react-native-gesture-handler', () => ({
  ...jest.requireActual('../../test/animationMocks').gestureHandler,
  GestureHandlerRootView: jest.requireActual('react-native').View,
}));
jest.mock('../today/OutfitPiece', () => ({ OutfitPiece: () => null }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn() },
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('../../ui/WeatherBackground', () => ({ WeatherBackground: () => null }));
jest.mock('../today/useDayWeather', () => ({
  useDayWeather: () => ({ weather: { ambience: 'soleil' } }),
}));
jest.mock('../../db/client', () => ({ db: {} }));
jest.mock('../../db/repositories/garmentLifecycle', () => ({
  applyLifecycle: jest.fn(() => ({ ok: true })),
  settleDrying: jest.fn(),
}));
jest.mock('../../db/repositories/garments', () => ({ setFavorite: jest.fn() }));
jest.mock('../../db/repositories/wardrobe', () => ({ loadWardrobeGarments: jest.fn() }));
jest.mock('../../db/repositories/settings', () => ({
  getSettings: () => ({ airingEnabled: true, dryingRackCountsAsStorage: true }),
}));
jest.mock('../../db/repositories/wardrobes', () => ({
  getActiveWardrobe: () => ({ id: 'w', timeZone: 'Europe/Paris' }),
}));

function piece(name: string, overrides: Partial<WardrobeGarment> = {}): WardrobeGarment {
  return {
    id: name,
    name,
    slot: 'top',
    subtype: 'tshirt',
    statementPiece: false,
    isFavorite: false,
    wearCount: 0,
    location: 'stored',
    toIron: false,
    photoPath: `photos/${name}.png`,
    sport: false,
    ...overrides,
  };
}

// The radial menu is hosted above every screen (root layout).
const renderScreen = () =>
  render(
    <RadialMenuProvider>
      <WardrobeScreen />
    </RadialMenuProvider>,
  );

const CAROUSEL_HINT = '. Appui long pour changer les statuts';

beforeEach(() => {
  jest.mocked(applyLifecycle).mockClear();
  jest.mocked(setFavorite).mockClear();
  jest.mocked(loadWardrobeGarments).mockReturnValue([
    piece('T-shirt rayé', {
      statementPiece: true,
      wearCount: 1,
      isFavorite: true,
      location: 'airing',
    }),
    piece('Chemise blanche', { location: 'dirty' }),
    piece('Débardeur noir'),
    piece('Jean brut', { slot: 'bottom' }),
  ]);
});

describe('WardrobeScreen', () => {
  it('shows the current piece with its badge, wears, statuses and position', async () => {
    await renderScreen();
    expect(screen.getByLabelText('Hauts, pièce 1 sur 3')).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        `T-shirt rayé, pièce forte, porté 1 fois, favori, sur le balcon${CAROUSEL_HINT}`,
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('Pièce forte')).toBeOnTheScreen();
    expect(screen.getByText('Porté 1 fois')).toBeOnTheScreen();
    expect(screen.getByRole('image', { name: 'Favori' })).toBeOnTheScreen();
    expect(screen.getByRole('image', { name: 'Sur le balcon' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Pièce 1 sur 3')).toHaveTextContent('1 / 3');
  });

  it('browses the next piece by its accessibility action', async () => {
    await renderScreen();
    await fireEvent(screen.getByLabelText(/^T-shirt rayé/), 'accessibilityAction', {
      nativeEvent: { actionName: 'next' },
    });
    expect(screen.getByLabelText(`Chemise blanche, au sale${CAROUSEL_HINT}`)).toBeOnTheScreen();
    expect(screen.getByLabelText('Hauts, pièce 2 sur 3')).toBeOnTheScreen();
  });

  it('changes category with the pills', async () => {
    await renderScreen();
    expect(screen.getByRole('button', { name: 'Pulls et gilets' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Vestes et manteaux' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Bas' }));
    expect(screen.getByRole('button', { name: 'Bas' })).toBeSelected();
    expect(screen.getByLabelText('Bas, pièce 1 sur 1')).toBeOnTheScreen();
    expect(screen.getByLabelText(`Jean brut${CAROUSEL_HINT}`)).toBeOnTheScreen();
  });

  it('narrows the pieces with the filters, which add up', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Disponibles' }));
    expect(screen.getByRole('button', { name: 'Disponibles' })).toBeSelected();
    expect(screen.getByLabelText('Hauts, pièce 1 sur 2')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Favoris' }));
    expect(screen.getByLabelText('Hauts, pièce 1 sur 1')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Disponibles' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Favoris' }));
    expect(screen.getByLabelText('Hauts, pièce 1 sur 3')).toBeOnTheScreen();
  });

  it('shows the pieces as a grid, and back as a carousel', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Afficher en grille' }));
    expect(
      screen.getByLabelText('T-shirt rayé, favori, sur le balcon, pièce forte'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Chemise blanche, au sale')).toBeOnTheScreen();
    expect(screen.getByLabelText('Débardeur noir')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Hauts, pièce 1 sur 3')).not.toBeOnTheScreen();

    await fireEvent(screen.getByLabelText('Débardeur noir'), 'accessibilityAction', {
      nativeEvent: { actionName: 'favorite' },
    });
    expect(setFavorite).toHaveBeenCalledWith({}, 'Débardeur noir', true, expect.anything());

    await fireEvent.press(screen.getByRole('button', { name: 'Afficher en carrousel' }));
    expect(screen.getByLabelText('Hauts, pièce 1 sur 3')).toBeOnTheScreen();
  });

  it('offers the statuses fan as accessibility actions, without advice', async () => {
    await renderScreen();
    const carousel = screen.getByLabelText(/^T-shirt rayé/);
    const names = (carousel.props.accessibilityActions as { name: string; label?: string }[])
      .filter(({ label }) => label !== undefined)
      .map(({ label }) => label);
    expect(names).toEqual([
      'Pièce suivante',
      'Pièce précédente',
      'Favori',
      'Aérer sur le balcon, sélectionné',
      'Au sale',
      'Ranger',
      'À sécher',
      'Sur l’étendoir',
      'À repasser',
    ]);
  });

  it('writes a status chosen in the fan, from the Wardrobe', async () => {
    await renderScreen();
    const carousel = screen.getByLabelText(/^T-shirt rayé/);
    await fireEvent(carousel, 'accessibilityAction', { nativeEvent: { actionName: 'dirty' } });
    expect(applyLifecycle).toHaveBeenCalledWith(
      {},
      [
        {
          garmentId: 'T-shirt rayé',
          command: { type: 'setStatus', status: 'dirty', source: 'wardrobe' },
        },
      ],
      expect.anything(),
    );
    await fireEvent(carousel, 'accessibilityAction', { nativeEvent: { actionName: 'favorite' } });
    expect(setFavorite).toHaveBeenCalledWith({}, 'T-shirt rayé', false, expect.anything());
  });

  it('says a category has no piece yet, without filters, and adds some', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Chaussures' }));
    expect(screen.getByText('Aucune chaussure pour l’instant')).toBeOnTheScreen();
    expect(
      screen.getByText('Photographiez-les à la suite : quelques secondes par pièce.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Disponibles' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Afficher en grille' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Ajouter des chaussures' }));
    expect(router.push).toHaveBeenCalledWith('/add');
  });

  it('says where the pieces are when none is available', async () => {
    jest
      .mocked(loadWardrobeGarments)
      .mockReturnValue([
        piece('Chemise blanche', { location: 'dirty' }),
        piece('T-shirt rayé', { location: 'dirty' }),
        piece('Chemise en lin', { toIron: true }),
      ]);
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Disponibles' }));
    expect(screen.getByLabelText('Où sont les hauts')).toBeOnTheScreen();
    expect(screen.getByText('Aucun haut disponible')).toBeOnTheScreen();
    expect(screen.getByText('Tous vos hauts sont à laver ou à repasser.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('link', { name: 'Trier le linge' }));
    expect(router.navigate).toHaveBeenCalledWith('/laundry');
    await fireEvent.press(screen.getByRole('button', { name: 'Voir tous les hauts' }));
    expect(screen.getByLabelText('Hauts, pièce 1 sur 3')).toBeOnTheScreen();
  });

  it('says when the other filters leave nothing', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Sport' }));
    expect(screen.getByText('Aucun haut avec ces filtres')).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: 'Trier le linge' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Voir tous les hauts' }));
    expect(screen.getByRole('button', { name: 'Sport' })).not.toBeSelected();
  });
});
