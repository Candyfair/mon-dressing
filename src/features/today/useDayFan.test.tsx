import { renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import '../../i18n';
import type { StatusPiece } from '../../domain/statusMenu';
import { tabOfStatus } from './fanStatuses';
import { useDayFan } from './useDayFan';
import type { useToday } from './useToday';

type Today = ReturnType<typeof useToday>;

interface FakePiece extends StatusPiece {
  id: string;
  label: string;
}

function fakeToday(
  pieces: readonly FakePiece[],
  overrides: Partial<{ frozen: boolean; reference: boolean; airingEnabled: boolean | null }> = {},
) {
  const applyStatus = jest.fn<ReturnType<Today['applyStatus']>, Parameters<Today['applyStatus']>>(
    () => ({ left: true }),
  );
  const today = {
    pieces: new Map(pieces.map((piece) => [piece.id, piece])),
    settings: { airingEnabled: overrides.airingEnabled ?? true },
    frozen: overrides.frozen ?? false,
    reference: overrides.reference ?? false,
    applyStatus,
  } as unknown as Today;
  return { today, applyStatus };
}

const TEE: FakePiece = {
  id: 'tee',
  label: 'Chemise blanche',
  slot: 'top',
  location: 'stored',
  toIron: false,
  isFavorite: false,
};
const SHOES: FakePiece = { ...TEE, id: 'shoes', label: 'Baskets', slot: 'shoes' };

async function render(today: Today, enabled = true) {
  const { result } = await renderHook(() => useDayFan(today, enabled));
  return result.current;
}

describe('useDayFan', () => {
  beforeEach(() => jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockReturnValue());
  afterEach(() => jest.restoreAllMocks());

  it('offers the Wardrobe statuses, labelled, with no advice', async () => {
    const fan = await render(fakeToday([TEE]).today);
    const menu = fan.menuFor('tee');
    expect(menu?.actions.map((action) => action.label)).toEqual([
      'Favori',
      'Aérer sur le balcon',
      'Au sale',
      'À sécher',
      'Sur l’étendoir',
      'À repasser',
    ]);
    expect(menu?.recommendation).toBeUndefined();
  });

  it('highlights the active status as selected, and marks every active one', async () => {
    const aired = { ...TEE, location: 'airing', isFavorite: true } as const;
    const menu = (await render(fakeToday([aired]).today)).menuFor('tee');
    expect(menu?.recommendation).toEqual({
      actionId: 'airing',
      label: 'Sélectionné : aérer sur le balcon',
    });
    expect(menu?.actions.filter((action) => action.active).map((action) => action.id)).toEqual([
      'favorite',
      'airing',
    ]);
  });

  it('offers nothing on a validated outfit, on the reference wardrobe or when off', async () => {
    expect((await render(fakeToday([TEE], { frozen: true }).today)).menuFor('tee')).toBeNull();
    expect((await render(fakeToday([TEE], { reference: true }).today)).menuFor('tee')).toBeNull();
    expect((await render(fakeToday([TEE]).today, false)).menuFor('tee')).toBeNull();
  });

  it('writes the status from Today, says so, and sends the piece to its tab', async () => {
    const { today, applyStatus } = fakeToday([TEE]);
    const fan = await render(today);

    expect(fan.select('tee', 'dirty')).toEqual({ left: true, tab: 'laundry' });
    expect(applyStatus).toHaveBeenCalledWith('tee', {
      type: 'lifecycle',
      command: { type: 'setStatus', status: 'dirty', source: 'today' },
    });
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
      'Chemise blanche : au sale',
    );
  });

  it('says what releasing on an active status did', async () => {
    const { today, applyStatus } = fakeToday([{ ...TEE, isFavorite: true, toIron: true }]);
    applyStatus.mockReturnValue({ left: false });
    const fan = await render(today);

    expect(fan.select('tee', 'favorite')).toEqual({ left: false });
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(
      'Chemise blanche : retiré des favoris',
    );
    fan.select('tee', 'toIron');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(
      'Chemise blanche : plus à repasser',
    );
  });

  it('refuses an option not offered, and says when the writing failed', async () => {
    const { today, applyStatus } = fakeToday([SHOES, TEE]);
    const fan = await render(today);

    expect(fan.select('shoes', 'dirty')).toBeNull();
    expect(applyStatus).not.toHaveBeenCalled();

    applyStatus.mockReturnValue(null);
    expect(fan.select('tee', 'dirty')).toBeNull();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
      'Le statut n’a pas pu être changé. Réessayez.',
    );
  });
});

describe('tabOfStatus', () => {
  it('sends an aired piece to the Wardrobe, like the sort, and the laundry to the Laundry', () => {
    expect(tabOfStatus('airing')).toBe('wardrobe');
    expect(tabOfStatus('dirty')).toBe('laundry');
    expect(tabOfStatus('drying')).toBe('laundry');
    expect(tabOfStatus('onDryingRack')).toBe('laundry');
    expect(tabOfStatus('toIron')).toBe('laundry');
  });
});
