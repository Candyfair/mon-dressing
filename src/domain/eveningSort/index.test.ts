import {
  isAlreadyDirty,
  asksAiring,
  chooseSort,
  type DayOutfitForSort,
  initialSortChoices,
  putAwayTheRest,
  recommendedSort,
  sortPhase,
  sortMenu,
  type SortPiece,
  sortStart,
  sortSummary,
  unsortedPieces,
  washesAvoided,
} from '.';

const PARIS = 'Europe/Paris';
const DATE = '2026-11-21';
// 20:00 in Paris in November (UTC+1).
const AT_SORT = new Date('2026-11-21T19:00:00.000Z');

const outfit = (over: Partial<DayOutfitForSort> = {}): DayOutfitForSort => ({
  status: 'validated',
  pieceCount: 3,
  sortedAt: null,
  ...over,
});

const phaseAt = (now: Date, day: DayOutfitForSort) =>
  sortPhase({ now, date: DATE, timeZone: PARIS, eveningSortTime: '20:00', outfit: day });

describe('sortStart', () => {
  it('is the sort time on the wardrobe clock', () => {
    expect(sortStart(DATE, '20:00', PARIS)).toEqual(AT_SORT);
  });
});

describe('sortPhase', () => {
  it('is the day before the sort time', () => {
    expect(phaseAt(new Date(AT_SORT.getTime() - 1), outfit())).toBe('day');
  });

  it('sorts a validated or probable outfit from the sort time', () => {
    expect(phaseAt(AT_SORT, outfit())).toBe('sort');
    expect(phaseAt(AT_SORT, outfit({ status: 'probable' }))).toBe('sort');
  });

  it('is sorted once « Terminer le tri » was tapped', () => {
    expect(phaseAt(AT_SORT, outfit({ sortedAt: AT_SORT }))).toBe('sorted');
  });

  it('has nothing to sort without an outfit or without a piece', () => {
    expect(phaseAt(AT_SORT, outfit({ status: 'none', pieceCount: 0 }))).toBe('none');
    expect(phaseAt(AT_SORT, outfit({ status: 'probable', pieceCount: 0 }))).toBe('none');
  });
});

describe('the choices', () => {
  const pieces = [
    { id: 'shirt', slot: 'top', location: 'stored' },
    { id: 'jeans', slot: 'bottom', location: 'airing' },
    { id: 'boots', slot: 'shoes', location: 'stored' },
  ] as const;
  const ids = pieces.map((piece) => piece.id);

  it('start with the shoes put away', () => {
    expect(initialSortChoices(pieces)).toEqual({ boots: 'stored' });
  });

  it('start « au sale » for a piece sent to the laundry during the day', () => {
    const stained = [{ id: 'shirt', slot: 'top', location: 'dirty' }] as const;
    expect(isAlreadyDirty(stained[0])).toBe(true);
    expect(isAlreadyDirty({ location: 'drying' })).toBe(true);
    expect(isAlreadyDirty({ location: 'onDryingRack' })).toBe(false);
    expect(initialSortChoices(stained)).toEqual({ shirt: 'dirty' });
  });

  it('take a destination, change it, and drop it when released on it again', () => {
    const dirty = chooseSort({}, 'shirt', 'dirty');
    expect(dirty).toEqual({ shirt: 'dirty' });
    expect(chooseSort(dirty, 'shirt', 'airing')).toEqual({ shirt: 'airing' });
    expect(chooseSort(dirty, 'shirt', 'dirty')).toEqual({});
  });

  it('put the rest away, keeping what was chosen', () => {
    expect(putAwayTheRest({ shirt: 'dirty' }, ids)).toEqual({
      shirt: 'dirty',
      jeans: 'stored',
      boots: 'stored',
    });
  });

  it('list the pieces left unsorted, in order', () => {
    expect(unsortedPieces({ jeans: 'airing' }, ids)).toEqual(['shirt', 'boots']);
    expect(unsortedPieces(putAwayTheRest({}, ids), ids)).toEqual([]);
  });

  it('count each destination for the summary', () => {
    expect(sortSummary({ shirt: 'dirty', jeans: 'airing', boots: 'stored' })).toEqual({
      dirty: 1,
      airing: 1,
      stored: 1,
    });
    expect(sortSummary({})).toEqual({ dirty: 0, airing: 0, stored: 0 });
  });
});

describe('recommendedSort', () => {
  const tshirt: SortPiece = {
    id: 'tshirt',
    slot: 'top',
    location: 'stored',
    wearCount: 1,
    maxWears: 2,
  };
  const on = { wornToday: true, airingEnabled: true };

  it('airs a piece under its limit, and sends it to the laundry at the limit', () => {
    expect(recommendedSort(tshirt, on)).toBe('airing');
    expect(recommendedSort({ ...tshirt, wearCount: 2 }, on)).toBe('dirty');
  });

  it('counts the wear of a probable outfit, not recorded yet', () => {
    expect(recommendedSort(tshirt, { ...on, wornToday: false })).toBe('dirty');
  });

  it('washes a top under its limit when airing is off, and puts a jean away', () => {
    const jeans: SortPiece = {
      id: 'jeans',
      slot: 'bottom',
      location: 'stored',
      wearCount: 1,
      maxWears: 10,
    };
    expect(recommendedSort(tshirt, { ...on, airingEnabled: false })).toBe('dirty');
    expect(recommendedSort(jeans, { ...on, airingEnabled: false })).toBe('stored');
  });

  it('advises « au sale » for a piece already in the laundry', () => {
    expect(recommendedSort({ ...tshirt, location: 'dirty' }, on)).toBe('dirty');
  });

  it('always puts shoes away, which have no limit', () => {
    const boots: SortPiece = {
      id: 'boots',
      slot: 'shoes',
      location: 'stored',
      wearCount: 40,
      maxWears: null,
    };
    expect(recommendedSort(boots, on)).toBe('stored');
  });
});

describe('sortMenu', () => {
  const shirt = { slot: 'top', location: 'stored' } as const;
  const boots = { slot: 'shoes', location: 'stored' } as const;
  const on = { airingEnabled: true, recommended: 'airing' } as const;

  it('offers Aérer, Au sale and Ranger, the advice highlighted', () => {
    expect(sortMenu(shirt, undefined, on)).toEqual({
      destinations: ['airing', 'dirty', 'stored'],
      highlight: { destination: 'airing', kind: 'recommended', alreadyDirty: false },
    });
  });

  it('highlights the choice made instead of the advice', () => {
    expect(sortMenu(shirt, 'dirty', on).highlight).toEqual({
      destination: 'dirty',
      kind: 'selected',
      alreadyDirty: false,
    });
  });

  it('leaves Aérer out when airing is turned off', () => {
    const off = { airingEnabled: false, recommended: 'airing' } as const;
    expect(sortMenu(shirt, undefined, off)).toEqual({
      destinations: ['dirty', 'stored'],
      highlight: null,
    });
  });

  it('lets shoes air or be put away, never washed', () => {
    const advice = { airingEnabled: true, recommended: 'stored' } as const;
    expect(sortMenu(boots, 'stored', advice).destinations).toEqual(['airing', 'stored']);
    expect(sortMenu(boots, undefined, { ...advice, airingEnabled: false }).destinations).toEqual([
      'stored',
    ]);
  });

  it('says « Déjà au sale » for a piece sent to the laundry during the day', () => {
    const tee = { slot: 'top', location: 'dirty' } as const;
    const advice = { airingEnabled: true, recommended: 'dirty' } as const;
    expect(sortMenu(tee, undefined, advice).highlight?.alreadyDirty).toBe(true);
    expect(sortMenu(tee, 'dirty', advice).highlight).toEqual({
      destination: 'dirty',
      kind: 'selected',
      alreadyDirty: true,
    });
    expect(sortMenu(tee, 'stored', advice).highlight?.alreadyDirty).toBe(false);
  });
});

describe('asksAiring', () => {
  it('asks until answered, when a piece is advised to air', () => {
    expect(asksAiring(null, ['stored', 'airing'])).toBe(true);
    expect(asksAiring(true, ['airing'])).toBe(false);
    expect(asksAiring(false, ['airing'])).toBe(false);
  });

  it('waits for a piece that could be aired', () => {
    expect(asksAiring(null, ['dirty', 'stored', null])).toBe(false);
    expect(asksAiring(null, [])).toBe(false);
  });
});

describe('washesAvoided', () => {
  it('counts the pieces aired, never the shoes', () => {
    const pieces = new Map([
      ['sweater', { slot: 'top' }],
      ['jeans', { slot: 'bottom' }],
      ['boots', { slot: 'shoes' }],
    ] as const);
    expect(washesAvoided({ sweater: 'airing', jeans: 'dirty', boots: 'airing' }, pieces)).toBe(1);
    expect(washesAvoided({ boots: 'airing' }, pieces)).toBe(0);
  });
});
