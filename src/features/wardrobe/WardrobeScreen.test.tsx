import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { AccessibilityInfo } from 'react-native';

import '../../i18n';
import { applyLifecycle } from '../../db/repositories/garmentLifecycle';
import { setFavorite } from '../../db/repositories/garments';
import {
  deleteGarment,
  type GarmentSheetData,
  getGarmentSheet,
  retryCutout,
  setGarmentFlags,
  setGarmentType,
  setGarmentUsages,
} from '../../db/repositories/garmentSheet';
import { cutoutQueue } from '../add/cutout';
import { deleteGarmentPhotos } from '../add/photos/photoStore';
import { getSettings } from '../../db/repositories/settings';
import { loadWardrobeGarments, type WardrobeGarment } from '../../db/repositories/wardrobe';
import type { Settings } from '../../db/schema';
import { moveAccessibilityFocus } from '../../ui/accessibilityFocus';
import { RadialMenuProvider } from '../../ui/RadialMenuProvider';
import { animationControls } from '../../test/animationMocks';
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
}));
jest.mock('../shared/tabFocus', () => ({
  useTabFocusEffect: (_tab: string, effect: () => void) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('../../ui/accessibilityFocus', () => ({ moveAccessibilityFocus: jest.fn() }));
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
jest.mock('../../db/repositories/garments', () => ({
  ...jest.requireActual('../../db/repositories/garments'),
  setFavorite: jest.fn(),
  recentSubtypes: () => ['shirt'],
}));
jest.mock('../../db/repositories/garmentSheet', () => ({
  getGarmentSheet: jest.fn(),
  setGarmentFlags: jest.fn(),
  setGarmentUsages: jest.fn(),
  setGarmentType: jest.fn(() => true),
  retryCutout: jest.fn(),
  deleteGarment: jest.fn(),
}));
jest.mock('../add/cutout', () => ({
  cutoutQueue: { resume: jest.fn(), idle: () => Promise.resolve() },
}));
jest.mock('../add/photos/photoStore', () => ({
  photoUri: (path: string) => `file:///${path}`,
  deleteGarmentPhotos: jest.fn(),
}));
jest.mock('../../db/repositories/wardrobe', () => ({ loadWardrobeGarments: jest.fn() }));
jest.mock('../../db/repositories/settings', () => ({ getSettings: jest.fn() }));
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
    bike: false,
    ...overrides,
  };
}

// The Wardrobe reads these settings only: the rest of the row stays out.
const settingsWith = (overrides: Pick<Settings, 'wardrobeBikeFilter'>) =>
  ({ airingEnabled: true, dryingRackCountsAsStorage: true, ...overrides }) as Settings;

// The radial menu is hosted above every screen (root layout).
const renderScreen = () =>
  render(
    <RadialMenuProvider>
      <WardrobeScreen />
    </RadialMenuProvider>,
  );

const CAROUSEL_HINT = '. Toucher pour voir la fiche, appui long pour changer les statuts';

function sheetOf(overrides: Partial<GarmentSheetData> = {}): GarmentSheetData {
  return {
    id: 'T-shirt rayé',
    name: 'T-shirt rayé',
    subtype: 'tshirt',
    slot: 'top',
    wearCount: 4,
    location: 'stored',
    toIron: false,
    isFavorite: true,
    statementPiece: false,
    needsIroning: false,
    photoOriginalPath: 'photos/a/original.jpg',
    photoCutoutPath: 'photos/a/cutout.png',
    cutoutStatus: 'done',
    useCutout: true,
    usages: ['weather.hot', 'weather.mild', 'activity.remote', 'activity.relax'],
    ...overrides,
  };
}

const openSheet = async () => {
  await fireEvent(screen.getByLabelText(/^T-shirt rayé/), 'accessibilityAction', {
    nativeEvent: { actionName: 'activate' },
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getGarmentSheet).mockReturnValue(sheetOf());
  jest.mocked(getSettings).mockReturnValue(settingsWith({ wardrobeBikeFilter: false }));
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

  it('shows « Vélo » with its setting only, then narrows to the pieces for cycling', async () => {
    jest
      .mocked(loadWardrobeGarments)
      .mockReturnValue([piece('T-shirt rayé', { bike: true }), piece('Chemise blanche')]);
    await renderScreen();
    expect(screen.queryByRole('button', { name: 'Vélo' })).toBeNull();

    jest.mocked(getSettings).mockReturnValue(settingsWith({ wardrobeBikeFilter: true }));
    await screen.unmount();
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Vélo' }));
    expect(screen.getByRole('button', { name: 'Vélo' })).toBeSelected();
    expect(screen.getByLabelText('Hauts, pièce 1 sur 1')).toBeOnTheScreen();
    expect(screen.getByLabelText(`T-shirt rayé${CAROUSEL_HINT}`)).toBeOnTheScreen();
  });

  it('offers the settings and the add button', async () => {
    await renderScreen();
    expect(screen.getByRole('button', { name: 'Réglages' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Ajouter des vêtements' }));
    expect(router.push).toHaveBeenCalledWith('/add');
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
    // Its own add button only, not the floating one.
    expect(screen.queryByRole('button', { name: 'Ajouter des vêtements' })).not.toBeOnTheScreen();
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

  it('opens the sheet of the piece on a tap, saved as it changes', async () => {
    await renderScreen();
    await openSheet();
    expect(screen.getByText('Enregistré automatiquement')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'T-shirt' })).toBeOnTheScreen();
    expect(screen.getByText('Porté 4 fois · Disponible')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Détourée' })).toBeChecked();
    expect(screen.getByText('Chaud, Doux')).toBeOnTheScreen();
    expect(screen.getByText('Télétravail, Détente')).toBeOnTheScreen();
    expect(screen.getAllByText('Tous les cas')).toHaveLength(2);
    expect(screen.queryByText('Bureau')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('switch', { name: 'Pièce forte' }));
    expect(setGarmentFlags).toHaveBeenCalledWith(
      {},
      'T-shirt rayé',
      { statementPiece: true },
      expect.anything(),
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Photo d’origine' }));
    expect(setGarmentFlags).toHaveBeenCalledWith(
      {},
      'T-shirt rayé',
      { useCutout: false },
      expect.anything(),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Froid' }));
    expect(setGarmentUsages).toHaveBeenCalledWith(
      {},
      'T-shirt rayé',
      ['weather.mild', 'activity.remote', 'activity.relax', 'weather.cold'],
      expect.anything(),
    );
    await fireEvent.press(screen.getByRole('button', { name: /^Activité/ }));
    expect(screen.getByRole('button', { name: 'Bureau' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Fermer la fiche' }));
    // Gone once it has slid down.
    await act(async () => animationControls.finishTimings());
    expect(screen.queryByText('Enregistré automatiquement')).not.toBeOnTheScreen();
  });

  it('says where an unavailable piece is', async () => {
    jest.mocked(getGarmentSheet).mockReturnValue(sheetOf({ location: 'dirty', wearCount: 0 }));
    await renderScreen();
    await openSheet();
    expect(screen.getByText('Au sale')).toBeOnTheScreen();
  });

  it('changes the type, leaving out the shoes for a piece in the laundry', async () => {
    jest.mocked(getGarmentSheet).mockReturnValue(sheetOf({ location: 'dirty' }));
    await renderScreen();
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Changer de type' }));
    expect(screen.getByRole('header', { name: 'Quel type de pièce ?' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Baskets' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Robe' }));
    expect(setGarmentType).toHaveBeenCalledWith({}, 'T-shirt rayé', 'dress', expect.anything());
    expect(screen.getByRole('header', { name: 'T-shirt' })).toBeOnTheScreen();
  });

  it('says when the type could not be changed', async () => {
    jest.mocked(setGarmentType).mockReturnValueOnce(false);
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await renderScreen();
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Changer de type' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Robe' }));
    expect(announce).toHaveBeenCalledWith('Type inchangé : la pièce est au linge.');
  });

  it('offers to retry a failed cutout, and no ironing for shoes', async () => {
    jest.mocked(getGarmentSheet).mockReturnValue(
      sheetOf({
        cutoutStatus: 'failed',
        photoCutoutPath: null,
        slot: 'shoes',
        subtype: 'sneakers',
      }),
    );
    await renderScreen();
    await openSheet();
    expect(
      screen.getByText('Le détourage n’a pas fonctionné. La photo d’origine est utilisée.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Détourée' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Photo d’origine' })).toBeChecked();
    expect(screen.queryByRole('switch', { name: 'Se repasse' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(retryCutout).toHaveBeenCalledWith({}, 'T-shirt rayé', expect.anything());
    expect(cutoutQueue.resume).toHaveBeenCalledWith([
      { garmentId: 'T-shirt rayé', sourceUri: 'file:///photos/a/original.jpg' },
    ]);
  });

  it('deletes a piece after asking, the sheet closed first', async () => {
    await renderScreen();
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Supprimer la pièce' }));
    expect(screen.queryByText('Enregistré automatiquement')).not.toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Supprimer ce T-shirt ?' })).toBeOnTheScreen();
    expect(
      screen.getByText('Il disparaîtra du Dressing et ne sera plus proposé dans vos tenues.'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Garder' }));
    expect(deleteGarment).not.toHaveBeenCalled();

    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Supprimer la pièce' }));
    jest
      .mocked(loadWardrobeGarments)
      .mockReturnValue([piece('Chemise blanche', { location: 'dirty' }), piece('Débardeur noir')]);
    await fireEvent.press(screen.getByRole('button', { name: 'Supprimer' }));
    expect(deleteGarment).toHaveBeenCalledWith({}, 'T-shirt rayé');
    expect(deleteGarmentPhotos).toHaveBeenCalledWith('T-shirt rayé');
    expect(screen.getByLabelText('Hauts, pièce 1 sur 2')).toBeOnTheScreen();
  });

  it('gives the focus to the piece that takes the place of the one deleted', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Afficher en grille' }));
    // The sheet shown is the striped T-shirt's (sheetOf).
    await fireEvent(screen.getByLabelText('Débardeur noir'), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Supprimer la pièce' }));
    jest.mocked(moveAccessibilityFocus).mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Supprimer' }));
    expect(moveAccessibilityFocus).toHaveBeenCalledTimes(1);
    const [target] = jest.mocked(moveAccessibilityFocus).mock.calls[0] ?? [];
    expect(
      (target as { props?: { accessibilityLabel?: string } } | null | undefined)?.props
        ?.accessibilityLabel,
    ).toMatch(/^Chemise blanche/);
  });

  it('asks in the gender of the type', async () => {
    jest.mocked(getGarmentSheet).mockReturnValue(sheetOf({ subtype: 'dress', slot: 'onePiece' }));
    await renderScreen();
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Supprimer la pièce' }));
    expect(screen.getByRole('header', { name: 'Supprimer cette robe ?' })).toBeOnTheScreen();
    expect(
      screen.getByText('Elle disparaîtra du Dressing et ne sera plus proposée dans vos tenues.'),
    ).toBeOnTheScreen();
  });

  it('opens a grid tile on a tap', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Afficher en grille' }));
    await fireEvent(screen.getByLabelText('Débardeur noir'), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    expect(getGarmentSheet).toHaveBeenLastCalledWith({}, 'Débardeur noir');
  });
});
