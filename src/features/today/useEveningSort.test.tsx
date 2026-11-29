import { act, renderHook } from '@testing-library/react-native';

import '../../i18n';
import { referenceWardrobe } from '../../domain/engine/__fixtures__/wardrobe';
import { loadEngineGarments } from '../../db/repositories/engineInputs';
import { garmentThumbnails } from '../../db/repositories/garments';
import { type DaySort, finishSort, saveProbableOutfit } from '../../db/repositories/outfits';
import { setAiringEnabled } from '../../db/repositories/settings';
import type { OutfitSelection } from '../../domain/engine';
import { useEveningSort } from './useEveningSort';
import { useToday } from './useToday';

// Each render registers Today's focus effect, then the sort's: coming back
// runs the latest two, in that order.
const mockFocusEffects: (() => void)[] = [];
const mockRefocus = () => mockFocusEffects.slice(-2).forEach((effect) => effect());

jest.mock('../shared/tabFocus', () => ({
  useTabFocusEffect: (_tab: string, effect: () => void) => {
    mockFocusEffects.push(effect);
  },
}));
jest.mock('../../db/client', () => ({ db: {} }));
jest.mock('../../db/repositories/engineInputs', () => ({
  loadEngineGarments: jest.fn(),
  yesterdayOutfit: () => null,
}));
jest.mock('../../db/repositories/garments', () => ({ garmentThumbnails: jest.fn() }));
jest.mock('../../db/repositories/settings', () => ({ setAiringEnabled: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));
jest.mock('../../db/repositories/garmentLifecycle', () => ({
  ...jest.requireActual<object>('../../db/repositories/garmentLifecycle'),
  settleDrying: jest.fn(),
}));
// The day's outfit, as the repository would store it.
let mockDay: DaySort = { status: 'none' };
jest.mock('../../db/repositories/outfits', () => ({
  todayOutfit: () =>
    mockDay.status === 'validated'
      ? { status: 'validated', id: mockDay.id, selection: mockDay.selection }
      : { status: 'none' },
  daySort: () => mockDay,
  validateOutfit: jest.fn(),
  undoValidation: jest.fn(),
  saveProbableOutfit: jest.fn(),
  finishSort: jest.fn(() => ({ ok: true })),
  washesAvoidedThisMonth: () => 6,
  sortedChoices: () => ({ top: 'airing', shoes: 'stored' }),
}));
let mockAiring: boolean | null = true;
jest.mock('./useDayWeather', () => {
  const { SCENARIO_SETTINGS: settings } = jest.requireActual<
    typeof import('../../domain/engine/__fixtures__/scenarios')
  >('../../domain/engine/__fixtures__/scenarios');
  const day = {
    date: '2026-11-17',
    wardrobe: { id: 'wardrobe', timeZone: 'Europe/Paris' },
    context: { activity: 'office', commuteModes: ['walking'], occasion: 'everyday' },
    settings: { ...settings, lunchOutingEnabled: false, eveningSortTime: '20:00' },
    forecast: null,
    weather: { weather: null, lines: null, ambience: null, indoorDay: false },
  };
  // One object per airing setting: a new one each render would restart Today.
  const days = new Map(
    [true, false, null].map((airingEnabled) => [
      airingEnabled,
      { ...day, settings: { ...day.settings, airingEnabled } },
    ]),
  );
  return { useDayWeather: () => days.get(mockAiring) };
});

// 20:00 in Paris in November (UTC+1).
const SORT_TIME = new Date('2026-11-17T19:00:00.000Z');
const garments = referenceWardrobe();

async function renderSort() {
  const { result } = await renderHook(() => {
    const today = useToday();
    return { today, evening: useEveningSort(today) };
  });
  return result;
}

function piecesOf(selection: OutfitSelection): string[] {
  return Object.values(selection);
}

describe('useEveningSort', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: SORT_TIME });
    mockDay = { status: 'none' };
    mockAiring = true;
    jest.clearAllMocks();
    jest.mocked(loadEngineGarments).mockReturnValue(garments);
    jest.mocked(garmentThumbnails).mockReturnValue([]);
    mockFocusEffects.length = 0;
  });
  afterEach(() => jest.useRealTimers());

  it('keeps the day before the sort time, then sorts the outfit shown', async () => {
    jest.setSystemTime(new Date(SORT_TIME.getTime() - 60_000));
    const result = await renderSort();
    expect(result.current.evening.phase).toBe('day');

    const shown = result.current.today.outfit;
    jest.mocked(saveProbableOutfit).mockImplementation(() => {
      mockDay = { status: 'probable', id: 'probable', selection: shown, sortedAt: null };
    });
    await act(async () => jest.advanceTimersByTime(60_000));

    expect(saveProbableOutfit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ selection: shown }),
      expect.anything(),
    );
    expect(result.current.evening.phase).toBe('sort');
    expect(result.current.evening.rowsLocked).toBe(false);
  });

  it('starts with the shoes put away, and puts the rest away on demand', async () => {
    const result = await renderSort();
    const selection = result.current.today.outfit;
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());

    const { evening } = result.current;
    expect(evening.phase).toBe('sort');
    expect(evening.rowsLocked).toBe(true);
    expect(selection.shoes).toBeDefined();
    expect(evening.choices).toEqual({ [selection.shoes ?? '']: 'stored' });
    expect(evening.sortedCount).toBe(1);
    expect(evening.total).toBe(piecesOf(selection).length);

    let rest = {};
    await act(async () => {
      rest = result.current.evening.putAwayRest();
    });
    expect(result.current.evening.unsorted).toEqual([]);
    expect(rest).toEqual(result.current.evening.choices);

    // « Ranger le reste et terminer »: the sort ends on those choices.
    await act(async () => {
      result.current.evening.finish(rest);
    });
    expect(finishSort).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ choices: rest }),
      expect.anything(),
    );
  });

  it('changes and drops a choice from the fan', async () => {
    const result = await renderSort();
    const selection = result.current.today.outfit;
    const top = selection.top ?? '';
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());

    await act(async () => result.current.evening.select(top, 'dirty'));
    expect(result.current.evening.choices[top]).toBe('dirty');
    const actions = result.current.evening.menuFor(top).actions;
    expect(actions.find((action) => action.id === 'dirty')?.active).toBe(true);

    await act(async () => result.current.evening.select(top, 'dirty'));
    expect(result.current.evening.choices[top]).toBeUndefined();
  });

  it('starts a piece sent to the laundry during the day « au sale », and lets it change', async () => {
    const result = await renderSort();
    const selection = result.current.today.outfit;
    const top = selection.top ?? '';
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    // Coffee at noon: the top went to the laundry from the Wardrobe.
    jest
      .mocked(loadEngineGarments)
      .mockReturnValue(
        garments.map((garment) =>
          garment.id === top ? { ...garment, location: 'dirty' as const } : garment,
        ),
      );
    await act(async () => mockRefocus());

    expect(result.current.evening.choices[top]).toBe('dirty');
    expect(result.current.evening.menuFor(top).recommendation).toEqual({
      actionId: 'dirty',
      label: 'Déjà au sale',
    });
    // Washed and put away since: the evening says so.
    await act(async () => result.current.evening.select(top, 'stored'));
    expect(result.current.evening.choices[top]).toBe('stored');
    expect(result.current.evening.menuFor(top).recommendation?.label).toBe('Sélectionné : ranger');
  });

  it('offers Aérer, Au sale and Ranger, the advised one named so; shoes air or are put away', async () => {
    const result = await renderSort();
    const selection = result.current.today.outfit;
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());

    const shoesId = selection.shoes ?? '';
    const shoes = result.current.evening.menuFor(shoesId);
    expect(shoes.actions.map((action) => action.id)).toEqual(['airing', 'stored']);
    expect(shoes.recommendation?.actionId).toBe('stored');
    // Au sale is not offered: never taken, even if asked.
    await act(async () => result.current.evening.select(shoesId, 'dirty'));
    expect(result.current.evening.choices[shoesId]).toBe('stored');
    const top = result.current.evening.menuFor(selection.top ?? '');
    expect(top.actions.map((action) => action.id)).toEqual(['airing', 'dirty', 'stored']);
    expect(top.recommendation?.label).toMatch(/^Conseillé : /);
    const advised = top.actions.find((action) => action.id === top.recommendation?.actionId);
    expect(advised?.accessibilityLabel).toBe(`${advised?.label ?? ''}, conseillé`);
  });

  it('highlights the choice made instead of the advice, until it is dropped', async () => {
    const result = await renderSort();
    const selection = result.current.today.outfit;
    const top = selection.top ?? '';
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());
    const advice = result.current.evening.menuFor(top).recommendation;
    const other = advice?.actionId === 'dirty' ? 'stored' : 'dirty';

    await act(async () => result.current.evening.select(top, other));
    const chosen = result.current.evening.menuFor(top);
    expect(chosen.recommendation).toEqual({
      actionId: other,
      label: other === 'dirty' ? 'Sélectionné : au sale' : 'Sélectionné : ranger',
    });
    expect(chosen.actions.find((action) => action.id === other)?.accessibilityLabel).toMatch(
      /, sélectionné$/,
    );

    await act(async () => result.current.evening.select(top, other));
    expect(result.current.evening.menuFor(top).recommendation).toEqual(advice);
  });

  it('offers Aérer until airing is chosen or turned off', async () => {
    mockAiring = null;
    const result = await renderSort();
    const selection = result.current.today.outfit;
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());

    const ids = result.current.evening.menuFor(selection.top ?? '').actions.map((a) => a.id);
    expect(ids).toEqual(['airing', 'dirty', 'stored']);
  });

  it('asks « Aérer plutôt que laver ? » at the start of the sort, until answered', async () => {
    mockAiring = null;
    const result = await renderSort();
    expect(result.current.evening.asksAiring).toBe(false);
    const selection = result.current.today.outfit;
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());
    expect(result.current.evening.asksAiring).toBe(true);

    await act(async () => result.current.evening.answerAiring(true));
    expect(setAiringEnabled).toHaveBeenCalledWith({}, true);
    expect(result.current.evening.asksAiring).toBe(false);
    expect(result.current.evening.airingEnabled).toBe(true);
  });

  it('turns airing off on « Pas maintenant »', async () => {
    mockAiring = null;
    const result = await renderSort();
    const selection = result.current.today.outfit;
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());

    await act(async () => result.current.evening.answerAiring(false));
    expect(setAiringEnabled).toHaveBeenCalledWith({}, false);
    expect(result.current.evening.asksAiring).toBe(false);
    const ids = result.current.evening.menuFor(selection.top ?? '').actions.map((a) => a.id);
    expect(ids).toEqual(['dirty', 'stored']);
  });

  it('asks again at the next sort when closed without an answer', async () => {
    mockAiring = null;
    const result = await renderSort();
    const selection = result.current.today.outfit;
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());

    await act(async () => result.current.evening.putOffAiring());
    expect(result.current.evening.asksAiring).toBe(false);
    expect(setAiringEnabled).not.toHaveBeenCalled();
    // Aérer is still offered tonight.
    expect(result.current.evening.airingEnabled).toBe(true);

    mockDay = { status: 'validated', id: 'next', selection, sortedAt: null };
    await act(async () => mockRefocus());
    expect(result.current.evening.asksAiring).toBe(true);
  });

  it('leaves Aérer out when airing is off', async () => {
    mockAiring = false;
    const result = await renderSort();
    const selection = result.current.today.outfit;
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());

    const ids = result.current.evening.menuFor(selection.top ?? '').actions.map((a) => a.id);
    expect(ids).toEqual(['dirty', 'stored']);
  });

  it('writes the choices at « Terminer le tri »', async () => {
    const result = await renderSort();
    const selection = result.current.today.outfit;
    const top = selection.top ?? '';
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());

    await act(async () => result.current.evening.select(top, 'airing'));
    // What the card will say, read before writing: the end animation starts at once.
    expect(result.current.evening.outcome()).toEqual({
      summary: { dirty: 0, airing: 1, stored: 1 },
      total: 2,
      washes: { today: 1, month: 7 },
    });
    jest.mocked(finishSort).mockImplementation(() => {
      mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: SORT_TIME };
      return { ok: true };
    });
    let finished = false;
    await act(async () => {
      finished = result.current.evening.finish();
    });

    expect(finished).toBe(true);
    expect(finishSort).toHaveBeenCalledWith(
      {},
      {
        wardrobeId: 'wardrobe',
        date: '2026-11-17',
        selection,
        choices: { [top]: 'airing', [selection.shoes ?? '']: 'stored' },
      },
      expect.anything(),
    );
    expect(result.current.evening.phase).toBe('sorted');
    // The washes avoided this month, and the card, read once sorted.
    expect(result.current.evening.washes).toEqual({ today: 1, month: 6 });
    expect(result.current.evening.summary).toEqual({ dirty: 0, airing: 1, stored: 1 });
    expect(result.current.evening.sortedTotal).toBe(2);
  });

  it('never counts aired shoes as a wash avoided', async () => {
    const result = await renderSort();
    const selection = result.current.today.outfit;
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());

    await act(async () => result.current.evening.select(selection.shoes ?? '', 'airing'));
    const { summary, washes } = result.current.evening.outcome();
    expect(summary.airing).toBe(1);
    expect(washes.today).toBe(0);
  });

  it('says when the sort could not be written, until the next choice', async () => {
    const result = await renderSort();
    const selection = result.current.today.outfit;
    const top = selection.top ?? '';
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());
    jest.mocked(finishSort).mockImplementationOnce(() => ({
      ok: false,
      reason: 'notAllowed',
      operation: { garmentId: top, command: { type: 'sort', to: 'dirty', outfitId: 'outfit' } },
    }));

    let finished = true;
    await act(async () => {
      finished = result.current.evening.finish();
    });

    expect(finished).toBe(false);
    expect(result.current.evening.phase).toBe('sort');
    expect(result.current.evening.failed).toBe(true);
    await act(async () => result.current.evening.select(top, 'dirty'));
    expect(result.current.evening.failed).toBe(false);
  });

  it('adds the piece worn to an empty row, and sorts it like the others', async () => {
    const result = await renderSort();
    const { top, shoes } = result.current.today.outfit;
    const selection = { top: top ?? '', shoes: shoes ?? '' };
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());
    expect(result.current.today.outfit).toEqual(selection);

    // The burst add opens for the bottom row, and saves two bottoms.
    await act(async () => result.current.today.addWornIn('bottom'));
    const bottom = garments.find((garment) => garment.slot === 'bottom');
    if (!bottom) throw new Error('no bottom in the reference wardrobe');
    const saved = (id: string, seconds: number) => ({
      ...bottom,
      id,
      createdAt: new Date(SORT_TIME.getTime() + seconds * 1000),
    });
    jest
      .mocked(loadEngineGarments)
      .mockReturnValue([...garments, saved('later', 20), saved('worn', 10)]);
    await act(async () => mockRefocus());

    // The first one joins the outfit, without a choice.
    expect(result.current.today.outfit).toEqual({ ...selection, bottom: 'worn' });
    expect(result.current.evening.total).toBe(3);
    expect(result.current.evening.choices.worn).toBeUndefined();

    await act(async () => result.current.evening.select('worn', 'dirty'));
    await act(async () => {
      result.current.evening.finish();
    });
    expect(finishSort).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        selection: { ...selection, bottom: 'worn' },
        choices: { worn: 'dirty', [selection.shoes]: 'stored' },
      }),
      expect.anything(),
    );
  });

  it('keeps the outfit shown when nothing is saved for the row', async () => {
    const result = await renderSort();
    const { top, shoes } = result.current.today.outfit;
    const selection = { top: top ?? '', shoes: shoes ?? '' };
    mockDay = { status: 'validated', id: 'outfit', selection, sortedAt: null };
    await act(async () => mockRefocus());

    await act(async () => result.current.today.addWornIn('bottom'));
    const shoe = garments.find((garment) => garment.slot === 'shoes');
    if (!shoe) throw new Error('no shoes in the reference wardrobe');
    jest
      .mocked(loadEngineGarments)
      .mockReturnValue([
        ...garments,
        { ...shoe, id: 'new-shoes', createdAt: new Date(SORT_TIME.getTime() + 1000) },
      ]);
    await act(async () => mockRefocus());

    expect(result.current.today.outfit).toEqual(selection);
    expect(result.current.evening.total).toBe(2);
  });
});
