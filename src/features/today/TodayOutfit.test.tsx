import { fireEvent, render, screen } from '@testing-library/react-native';

import '../../i18n';
import type { Suggestion } from '../../domain/engine';
import {
  initialChoice,
  layerStatuses,
  LOCKED_ROWS,
  type OutfitChoice,
  showRow,
} from './outfitChoice';
import { TodayOutfit } from './TodayOutfit';
import type { TodayPiece } from './useToday';

jest.mock(
  'react-native-reanimated',
  () => jest.requireActual('../../test/animationMocks').reanimated,
);
jest.mock('react-native-worklets', () => jest.requireActual('../../test/animationMocks').worklets);
jest.mock('react-native-gesture-handler', () => ({
  ...jest.requireActual('../../test/animationMocks').gestureHandler,
  GestureHandlerRootView: jest.requireActual('react-native').View,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('./pieceDescription', () => ({
  pieceDescription: (piece: { label: string }) => piece.label,
}));
jest.mock('./OutfitPiece', () => ({ OutfitPiece: () => null }));

const noRows = { top: [], bottom: [], midLayer: [], outerLayer: [], shoes: [] };
const noneProposed = {
  top: false,
  bottom: false,
  midLayer: false,
  outerLayer: false,
  shoes: false,
};
const SUGGESTION: Suggestion = {
  rows: { ...noRows, midLayer: ['sweater'] },
  others: noRows,
  proposedRows: { ...noneProposed, midLayer: true },
  outfit: {},
  coordinationBroken: false,
};
const PIECES = new Map([['sweater', { id: 'sweater', label: 'Pull écru' } as TodayPiece]]);
const SHEET = 'Couche 1, choisir parmi les couches compatibles';
const OTHER_PIECES = new Map([
  ...PIECES,
  [
    'linen',
    { id: 'linen', label: 'Chemise en lin', usages: ['weather.hot'] } as unknown as TodayPiece,
  ],
]);

function outfit(choice: OutfitChoice, locked = false) {
  return (
    <TodayOutfit
      suggestion={SUGGESTION}
      pieces={PIECES}
      choice={choice}
      onChoiceChange={jest.fn()}
      rowStatus={LOCKED_ROWS}
      layerStatus={layerStatuses(choice, SUGGESTION, [], () => true)}
      onChooseOther={jest.fn()}
      onAddPiece={jest.fn()}
      onCheckLaundry={jest.fn()}
      locked={locked}
      scale={1}
    />
  );
}

describe('TodayOutfit', () => {
  it('does not reopen the sheet of a layer that was hidden meanwhile', async () => {
    const shown = initialChoice(SUGGESTION);
    const { rerender } = await render(outfit(shown));
    await fireEvent.press(screen.getByRole('button', { name: /Pull écru/ }));
    expect(screen.getByLabelText(SHEET)).toBeTruthy();

    await rerender(outfit(showRow(shown, 'midLayer', false)));
    expect(screen.queryByLabelText(SHEET)).toBeNull();

    await rerender(outfit(shown));
    expect(screen.queryByLabelText(SHEET)).toBeNull();
  });

  it('opens no layer sheet once the outfit is validated', async () => {
    await render(outfit(initialChoice(SUGGESTION), true));

    expect(screen.queryByRole('button', { name: /Pull écru/ })).toBeNull();
    await fireEvent.press(screen.getByLabelText(/Pull écru/));
    expect(screen.queryByLabelText(SHEET)).toBeNull();
  });

  it('says a row is at the laundry instead of drawing its silhouette', async () => {
    const onCheckLaundry = jest.fn();
    await render(
      <TodayOutfit
        suggestion={SUGGESTION}
        pieces={PIECES}
        choice={initialChoice(SUGGESTION)}
        onChoiceChange={jest.fn()}
        rowStatus={{ top: 'neverAdded', bottom: 'inLaundry', shoes: 'filled' }}
        layerStatus={{ midLayer: 'shown', outerLayer: 'none' }}
        onChooseOther={jest.fn()}
        onAddPiece={jest.fn()}
        onCheckLaundry={onCheckLaundry}
        scale={1}
      />,
    );

    expect(screen.getByRole('button', { name: 'Ajouter un haut' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ajouter un bas' })).toBeNull();
    expect(screen.getByText('Tous vos bas sont à laver ?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Vérifier dans la buanderie' }));
    expect(onCheckLaundry).toHaveBeenCalled();
  });

  it('opens the other pieces from the tile in place of an empty row, and chooses one', async () => {
    const onChooseOther = jest.fn();
    const engine: Suggestion = {
      ...SUGGESTION,
      others: { ...noRows, top: [{ id: 'linen', reason: 'weather' }] },
    };
    await render(
      <TodayOutfit
        suggestion={engine}
        pieces={OTHER_PIECES}
        choice={initialChoice(engine)}
        onChoiceChange={jest.fn()}
        rowStatus={{ top: 'others', bottom: 'filled', shoes: 'filled' }}
        layerStatus={{ midLayer: 'shown', outerLayer: 'none' }}
        onChooseOther={onChooseOther}
        onAddPiece={jest.fn()}
        onCheckLaundry={jest.fn()}
        scale={1}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Voir l’autre haut' }));
    expect(screen.getByText('Autres hauts')).toBeTruthy();
    expect(screen.getByText('Chaud')).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Chemise en lin, pas pour cette météo : Chaud' }),
    );
    expect(onChooseOther).toHaveBeenCalledWith('linen');
    expect(screen.queryByText('Autres hauts')).toBeNull();
  });

  it('says a layer the weather asks for is at the laundry', async () => {
    await render(
      <TodayOutfit
        suggestion={{
          ...SUGGESTION,
          rows: noRows,
          proposedRows: { ...noneProposed, outerLayer: true },
        }}
        pieces={PIECES}
        choice={initialChoice(SUGGESTION)}
        onChoiceChange={jest.fn()}
        rowStatus={LOCKED_ROWS}
        layerStatus={{ midLayer: 'none', outerLayer: 'inLaundry' }}
        onChooseOther={jest.fn()}
        onAddPiece={jest.fn()}
        onCheckLaundry={jest.fn()}
        scale={1}
      />,
    );
    expect(screen.getByText('Toutes vos vestes sont à laver ?')).toBeTruthy();
  });
});
