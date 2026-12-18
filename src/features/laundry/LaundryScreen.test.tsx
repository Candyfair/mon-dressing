import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import '../../i18n';
import { applyLifecycle } from '../../db/repositories/garmentLifecycle';
import { type LaundryGarment, loadLaundryGarments } from '../../db/repositories/laundry';
import type { Location } from '../../domain/types';
import { motion } from '../../ui/motion';
import { LaundryScreen } from './LaundryScreen';

jest.mock(
  'react-native-reanimated',
  () => jest.requireActual('../../test/animationMocks').reanimated,
);
jest.mock('react-native-worklets', () => jest.requireActual('../../test/animationMocks').worklets);
jest.mock('@rive-app/react-native', () => jest.requireActual('../../test/riveMock').rive);
jest.mock('../shared/tabFocus', () => ({
  useTabFocusEffect: (_tab: string, effect: () => void) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
// The shower's play number, read from the screen.
jest.mock('./ConfettiShower', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ConfettiShower: ({ play }: { play: number | null }) =>
      play === null ? null : <Text testID="shower">{play}</Text>,
  };
});
jest.mock('../../db/client', () => ({ db: {} }));
jest.mock('../../db/repositories/garmentLifecycle', () => ({
  applyLifecycle: jest.fn(() => ({ ok: true })),
  settleDrying: jest.fn(),
}));
jest.mock('../../db/repositories/laundry', () => ({ loadLaundryGarments: jest.fn() }));
jest.mock('../../db/repositories/settings', () => ({
  getSettings: () => ({ dryingDelayHours: 24 }),
}));
jest.mock('../../db/repositories/wardrobes', () => ({
  getActiveWardrobe: () => ({ id: 'w', timeZone: 'Europe/Paris' }),
}));

function piece(name: string, location: Location, toIron = false): LaundryGarment {
  return {
    id: name,
    name,
    subtype: 'shirt',
    photoPath: `photos/${name}.jpg`,
    location,
    locationSince: new Date(),
    toIron,
  };
}

beforeEach(() => {
  jest.mocked(applyLifecycle).mockClear();
  jest
    .mocked(loadLaundryGarments)
    .mockReturnValue([
      piece('Chemise blanche', 'dirty'),
      piece('T-shirt rayé', 'dirty'),
      piece('Jean brut', 'drying'),
      piece('Chemise bleu ciel', 'onDryingRack', true),
      piece('Robe portefeuille', 'onDryingRack'),
    ]);
});

describe('LaundryScreen', () => {
  it('shows the shelves with their counts', async () => {
    await render(<LaundryScreen />);
    expect(screen.getByText('5 pièces en cours')).toBeOnTheScreen();
    expect(screen.getByLabelText('Au sale, 2 pièces')).toBeOnTheScreen();
    expect(screen.getByLabelText('À repasser, 1 pièce')).toBeOnTheScreen();
    expect(screen.getByText('1 prête · 1 à repasser')).toBeOnTheScreen();
    expect(screen.queryByText('Déjà sec ?')).toBeOnTheScreen();
  });

  it('selects by tap, counts on the action, and washes the selection', async () => {
    await render(<LaundryScreen />);
    const wash = screen.getByRole('button', { name: 'Lessive faite' });
    expect(wash).toBeDisabled();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'T-shirt rayé' }));
    expect(screen.getByRole('checkbox', { name: 'T-shirt rayé' })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Lessive faite · 1' }));

    expect(applyLifecycle).toHaveBeenCalledWith(
      {},
      [{ garmentId: 'T-shirt rayé', command: { type: 'washDone' } }],
      expect.anything(),
    );
  });

  it('keeps one shelf selected at a time', async () => {
    await render(<LaundryScreen />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'T-shirt rayé' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Robe portefeuille' }));
    expect(screen.getByRole('checkbox', { name: 'T-shirt rayé' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Lessive faite' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Linge rangé · 1' })).toBeEnabled();

    const [dirtyAll] = screen.getAllByRole('button', { name: 'Tout sélectionner' });
    await fireEvent.press(dirtyAll!);
    expect(screen.getByRole('checkbox', { name: 'Robe portefeuille' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Lessive faite · 2' })).toBeEnabled();
  });

  it('selects with « Tout » only the pieces ready on the drying rack', async () => {
    await render(<LaundryScreen />);
    const [, rackAll] = screen.getAllByRole('button', { name: 'Tout sélectionner' });
    await fireEvent.press(rackAll!);
    await fireEvent.press(screen.getByRole('button', { name: 'Linge rangé · 1' }));
    expect(applyLifecycle).toHaveBeenCalledWith(
      {},
      [{ garmentId: 'Robe portefeuille', command: { type: 'putAway' } }],
      expect.anything(),
    );
  });

  it('dries the whole shelf from « Déjà sec ? » when nothing is selected', async () => {
    await render(<LaundryScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Déjà sec ?' }));
    expect(applyLifecycle).toHaveBeenCalledWith(
      {},
      [{ garmentId: 'Jean brut', command: { type: 'markDry', source: 'laundry' } }],
      expect.anything(),
    );
  });

  it('puts all the washing away after asking in place', async () => {
    await render(<LaundryScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tout est lavé et rangé' }));
    expect(applyLifecycle).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Tout ranger ?' }));
    const operations = jest.mocked(applyLifecycle).mock.calls[0]?.[1];
    expect(operations).toHaveLength(10);
    expect(operations).toContainEqual({ garmentId: 'Jean brut', command: { type: 'putAway' } });
  });

  it('says an empty shelf is empty while another one has pieces', async () => {
    jest.mocked(loadLaundryGarments).mockReturnValue([piece('Jean brut', 'drying')]);
    await render(<LaundryScreen />);
    expect(screen.getByLabelText('Au sale, 0 pièce')).toBeOnTheScreen();
    expect(screen.getByText('Rien à laver.')).toBeOnTheScreen();
    expect(screen.getByText('L’étendoir est libre.')).toBeOnTheScreen();
    expect(screen.getByText('Rien à repasser.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Tout sélectionner' })).toBeNull();
  });

  it('says when nothing is in the laundry', async () => {
    jest.mocked(loadLaundryGarments).mockReturnValue([]);
    await render(<LaundryScreen />);
    expect(screen.getByText('Tout est propre et rangé.')).toBeOnTheScreen();
  });

  describe('the frog of the empty Laundry', () => {
    // __DEV__ is read at render time, so a test can switch builds.
    const globals = global as typeof global & { __DEV__: boolean };
    // The frog is decorative on this screen, hidden from assistive technologies.
    const hidden = { includeHiddenElements: true };
    const dev = globals.__DEV__;
    afterEach(() => {
      globals.__DEV__ = dev;
    });

    it('is the animated Rive frog in development builds', async () => {
      globals.__DEV__ = true;
      jest.mocked(loadLaundryGarments).mockReturnValue([]);
      await render(<LaundryScreen />);
      expect(screen.getByTestId('rive-view', hidden)).toBeOnTheScreen();
      expect(screen.queryByTestId('laundry-frog', hidden)).toBeNull();
    });

    it('stays the PNG frog in release builds', async () => {
      globals.__DEV__ = false;
      jest.mocked(loadLaundryGarments).mockReturnValue([]);
      await render(<LaundryScreen />);
      expect(screen.getByTestId('laundry-frog', hidden)).toBeOnTheScreen();
      expect(screen.queryByTestId('rive-view', hidden)).toBeNull();
    });
  });

  describe('the shower when the shelves empty the Laundry', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest
        .mocked(loadLaundryGarments)
        .mockReturnValue([piece('Robe portefeuille', 'onDryingRack')]);
    });
    afterEach(() => jest.useRealTimers());

    const putTheDressAway = async () => {
      await render(<LaundryScreen />);
      await fireEvent.press(screen.getByRole('checkbox', { name: 'Robe portefeuille' }));
      jest.mocked(loadLaundryGarments).mockReturnValue([]);
      await fireEvent.press(screen.getByRole('button', { name: 'Linge rangé · 1' }));
    };

    it('plays once the last piece has left', async () => {
      await putTheDressAway();
      expect(screen.queryByTestId('shower')).toBeNull();
      await act(() => jest.advanceTimersByTime(motion.laundry.putAway.reloadAfter));
      expect(screen.getByTestId('shower')).toHaveTextContent('1');
      expect(screen.getByText('Tout est propre et rangé.')).toBeOnTheScreen();
    });

    it('still plays when another reload cuts the fade short', async () => {
      const listen = jest.spyOn(AppState, 'addEventListener');
      await putTheDressAway();
      const onChange = listen.mock.calls.at(-1)?.[1] as (state: AppStateStatus) => void;
      await act(() => onChange('active'));
      expect(screen.getByTestId('shower')).toHaveTextContent('1');
      await act(() => jest.advanceTimersByTime(motion.laundry.putAway.reloadAfter));
      expect(screen.getByTestId('shower')).toHaveTextContent('1');
    });

    it('does not play when nothing was written: the shelves were out of date', async () => {
      jest.mocked(applyLifecycle).mockReturnValueOnce({
        ok: false,
        reason: 'notAllowed',
        operation: { garmentId: 'Robe portefeuille', command: { type: 'putAway' } },
      });
      await putTheDressAway();
      await act(() => jest.advanceTimersByTime(motion.laundry.putAway.reloadAfter));
      expect(screen.getByText('Tout est propre et rangé.')).toBeOnTheScreen();
      expect(screen.queryByTestId('shower')).toBeNull();
    });
  });
});
