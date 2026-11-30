import type { WardrobeGarment } from '../../db/repositories/wardrobe';
import {
  type Category,
  CATEGORIES,
  filtersFor,
  type Filter,
  NO_FILTER,
  restingIndex,
  slotsOf,
  statusesOf,
  wardrobeView,
} from './wardrobeView';

function piece(id: string, overrides: Partial<WardrobeGarment> = {}): WardrobeGarment {
  return {
    id,
    name: id,
    slot: 'top',
    subtype: 'tshirt',
    statementPiece: false,
    isFavorite: false,
    wearCount: 0,
    location: 'stored',
    toIron: false,
    photoPath: `photos/${id}.png`,
    sport: false,
    bike: false,
    ...overrides,
  };
}

const RACK_STORES = { dryingRackCountsAsStorage: true };
const on = (...filters: Filter[]) => new Set(filters);
const ids = (view: ReturnType<typeof wardrobeView>) =>
  view.kind === 'pieces' ? view.pieces.map((shown) => shown.id) : view.kind;

describe('categories', () => {
  it('covers every slot once, one pill per layer', () => {
    const slots = CATEGORIES.flatMap((category: Category) => slotsOf(category));
    expect([...slots].sort()).toEqual(
      ['bottom', 'midLayer', 'onePiece', 'outerLayer', 'shoes', 'top'].sort(),
    );
    expect(slotsOf('midLayers')).toEqual(['midLayer']);
    expect(slotsOf('outerLayers')).toEqual(['outerLayer']);
  });
});

describe('wardrobeView', () => {
  const pieces = [
    piece('tee', { bike: true }),
    piece('jacket', { slot: 'outerLayer' }),
    piece('jumper', { slot: 'midLayer', isFavorite: true }),
    piece('dirtyTee', { location: 'dirty', isFavorite: true, sport: true }),
    piece('ironTee', { toIron: true, sport: true, bike: true }),
  ];

  it('shows the pieces of a category in the order they came', () => {
    expect(ids(wardrobeView(pieces, 'tops', NO_FILTER, RACK_STORES))).toEqual([
      'tee',
      'dirtyTee',
      'ironTee',
    ]);
    expect(ids(wardrobeView(pieces, 'midLayers', NO_FILTER, RACK_STORES))).toEqual(['jumper']);
    expect(ids(wardrobeView(pieces, 'outerLayers', NO_FILTER, RACK_STORES))).toEqual(['jacket']);
  });

  it('adds the filters up', () => {
    expect(ids(wardrobeView(pieces, 'tops', on('favorites'), RACK_STORES))).toEqual(['dirtyTee']);
    expect(ids(wardrobeView(pieces, 'tops', on('sport'), RACK_STORES))).toEqual([
      'dirtyTee',
      'ironTee',
    ]);
    expect(ids(wardrobeView(pieces, 'tops', on('available'), RACK_STORES))).toEqual(['tee']);
    expect(ids(wardrobeView(pieces, 'tops', on('bike'), RACK_STORES))).toEqual(['tee', 'ironTee']);
    expect(ids(wardrobeView(pieces, 'tops', on('bike', 'sport'), RACK_STORES))).toEqual([
      'ironTee',
    ]);
    expect(
      ids(wardrobeView(pieces, 'midLayers', on('available', 'favorites'), RACK_STORES)),
    ).toEqual(['jumper']);
    expect(wardrobeView(pieces, 'outerLayers', on('available', 'favorites'), RACK_STORES)).toEqual({
      kind: 'none',
    });
  });

  it('follows the drying rack setting for « Disponibles »', () => {
    const rack = [piece('rack', { location: 'onDryingRack' })];
    expect(ids(wardrobeView(rack, 'tops', on('available'), RACK_STORES))).toEqual(['rack']);
    expect(
      wardrobeView(rack, 'tops', on('available'), { dryingRackCountsAsStorage: false }),
    ).toEqual({ kind: 'away', away: [{ status: 'onDryingRack', count: 1 }] });
  });

  it('says a category is empty before any filter', () => {
    expect(wardrobeView(pieces, 'shoes', on('available'), RACK_STORES)).toEqual({ kind: 'empty' });
  });

  it('says where the pieces are when « Disponibles » leaves none', () => {
    const away = [
      piece('a', { location: 'dirty' }),
      piece('b', { location: 'dirty', toIron: true }),
      piece('c', { toIron: true }),
      piece('d', { location: 'drying' }),
      piece('e', { location: 'onDryingRack', toIron: true }),
    ];
    expect(wardrobeView(away, 'tops', on('available'), RACK_STORES)).toEqual({
      kind: 'away',
      away: [
        { status: 'dirty', count: 2 },
        { status: 'drying', count: 1 },
        { status: 'toIron', count: 2 },
      ],
    });
  });

  it('counts only the pieces the other filters let through', () => {
    expect(wardrobeView(pieces, 'tops', on('available', 'sport'), RACK_STORES)).toEqual({
      kind: 'away',
      away: [
        { status: 'dirty', count: 1 },
        { status: 'toIron', count: 1 },
      ],
    });
  });

  it('says nothing matches when the other filters leave none', () => {
    expect(wardrobeView(pieces, 'bottoms', NO_FILTER, RACK_STORES)).toEqual({ kind: 'empty' });
    expect(wardrobeView(pieces, 'outerLayers', on('sport'), RACK_STORES)).toEqual({ kind: 'none' });
    expect(wardrobeView(pieces, 'outerLayers', on('available', 'sport'), RACK_STORES)).toEqual({
      kind: 'none',
    });
  });
});

describe('statusesOf', () => {
  it('lists favourite, balcony, the laundry, then to iron', () => {
    expect(statusesOf(piece('a'))).toEqual([]);
    expect(statusesOf(piece('a', { isFavorite: true, location: 'airing' }))).toEqual([
      'favorite',
      'airing',
    ]);
    expect(statusesOf(piece('a', { location: 'onDryingRack', toIron: true }))).toEqual([
      'onDryingRack',
      'toIron',
    ]);
  });
});

describe('restingIndex', () => {
  const shown = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('stays on its piece, or takes the place of one that left', () => {
    expect(restingIndex(shown, undefined)).toBe(0);
    expect(restingIndex(shown, { id: 'c', index: 0 })).toBe(2);
    // Removed from the middle: the next piece; at the end: the one before.
    expect(restingIndex(shown, { id: 'gone', index: 1 })).toBe(1);
    expect(restingIndex(shown, { id: 'gone', index: 3 })).toBe(2);
    expect(restingIndex([], { id: 'gone', index: 0 })).toBe(0);
  });
});

describe('filtersFor', () => {
  it('offers « Vélo » with its setting only', () => {
    expect(filtersFor({ wardrobeBikeFilter: false })).toEqual(['available', 'favorites', 'sport']);
    expect(filtersFor({ wardrobeBikeFilter: true })).toEqual([
      'available',
      'favorites',
      'sport',
      'bike',
    ]);
  });
});
