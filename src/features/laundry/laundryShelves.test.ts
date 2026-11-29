import type { LaundryGarment } from '../../db/repositories/laundry';
import type { Location } from '../../domain/types';
import {
  dryTime,
  everythingAway,
  hasWashing,
  isAllSelected,
  laundryShelves,
  putAwayBy,
  selectableByAll,
} from './laundryShelves';

const SINCE = new Date('2026-11-29T08:00:00.000Z');

function piece(id: string, location: Location, toIron = false, since = SINCE): LaundryGarment {
  return {
    id,
    name: null,
    subtype: 'shirt',
    photoPath: `photos/${id}.jpg`,
    location,
    locationSince: since,
    toIron,
  };
}

describe('laundryShelves', () => {
  it('puts each piece on its shelf, one to iron on the drying rack on two, a wet one on one', () => {
    const shelves = laundryShelves(
      [
        piece('dirty', 'dirty'),
        piece('drying', 'drying'),
        piece('ready', 'onDryingRack'),
        piece('rackIron', 'onDryingRack', true),
        piece('basketIron', 'stored', true),
        piece('dirtyIron', 'dirty', true),
        piece('wetIron', 'drying', true),
      ],
      24,
    );
    const ids = (shelf: keyof typeof shelves.pieces) => shelves.pieces[shelf].map((p) => p.id);
    expect(ids('dirty')).toEqual(['dirty', 'dirtyIron']);
    expect(ids('drying')).toEqual(['drying', 'wetIron']);
    expect(ids('onDryingRack')).toEqual(['ready', 'rackIron']);
    // A wet piece is not ironed yet: it joins « À repasser » once dry.
    expect(ids('ironing')).toEqual(['rackIron', 'basketIron']);
    expect(shelves.total).toBe(7);
  });

  it('dries the first drying piece after the delay; nothing dries without one', () => {
    const later = new Date('2026-11-29T10:00:00.000Z');
    expect(
      laundryShelves([piece('a', 'drying'), piece('b', 'drying', false, later)], 24).dryAt,
    ).toEqual(new Date('2026-11-30T08:00:00.000Z'));
    expect(laundryShelves([piece('a', 'dirty')], 24).dryAt).toBeNull();
  });
});

describe('« Tout »', () => {
  const rack = [piece('ready', 'onDryingRack'), piece('iron', 'onDryingRack', true)];

  it('takes only the pieces ready to wear on the drying rack', () => {
    expect(selectableByAll('onDryingRack', rack)).toEqual(['ready']);
    expect(selectableByAll('ironing', rack)).toEqual(['ready', 'iron']);
  });

  it('is full once those are selected, and never on an empty set', () => {
    expect(isAllSelected('onDryingRack', rack, new Set(['ready']))).toBe(true);
    expect(isAllSelected('ironing', rack, new Set(['ready']))).toBe(false);
    expect(isAllSelected('onDryingRack', [rack[1]!], new Set())).toBe(false);
  });
});

describe('putting away', () => {
  const { pieces } = laundryShelves(
    [
      piece('dirty', 'dirty'),
      piece('wet', 'drying'),
      piece('ready', 'onDryingRack'),
      piece('rackIron', 'onDryingRack', true),
      piece('basketIron', 'stored', true),
    ],
    24,
  );

  it('sends confetti from the shelves a piece leaves for the wardrobe', () => {
    expect(putAwayBy('onDryingRack', ['ready'], pieces)?.onDryingRack).toEqual(['ready']);
    const ironed = putAwayBy('ironing', ['rackIron', 'basketIron'], pieces);
    expect(ironed?.ironing).toEqual(['rackIron', 'basketIron']);
    expect(ironed?.onDryingRack).toEqual(['rackIron']);
    expect(putAwayBy('dirty', ['dirty'], pieces)).toBeNull();
    expect(putAwayBy('drying', ['wet'], pieces)).toBeNull();
  });

  it('takes every washing to the wardrobe through the cycle, ironing left to do', () => {
    const { operations, leaving } = everythingAway(pieces);
    expect(operations.map((op) => `${op.garmentId}:${op.command.type}`)).toEqual([
      'dirty:washDone',
      'dirty:markDry',
      'dirty:putAway',
      'wet:markDry',
      'wet:putAway',
      'ready:putAway',
      'rackIron:putAway',
    ]);
    expect(leaving).toEqual({
      dirty: ['dirty'],
      drying: ['wet'],
      onDryingRack: ['ready', 'rackIron'],
      ironing: [],
    });
  });

  it('has washing to put away until only ironing is left', () => {
    expect(hasWashing(pieces)).toBe(true);
    const ironingOnly = laundryShelves([piece('basketIron', 'stored', true)], 24).pieces;
    expect(hasWashing(ironingOnly)).toBe(false);
  });
});

describe('dryTime', () => {
  const now = new Date('2026-11-29T10:00:00.000Z'); // Sunday 11:00 in Paris

  const at = (iso: string) => dryTime(new Date(iso), now, 'Europe/Paris');

  it('says today, tomorrow or the weekday', () => {
    expect(at('2026-11-29T15:20:00.000Z')).toEqual({ day: 'today', part: 'afternoon' });
    expect(at('2026-11-30T07:40:00.000Z')).toEqual({ day: 'tomorrow', part: 'morning' });
    expect(at('2026-12-01T19:00:00.000Z')).toEqual({ day: 2, part: 'evening' });
  });

  it('turns at noon and at 18:00, local time', () => {
    expect(at('2026-11-30T10:59:00.000Z')).toEqual({ day: 'tomorrow', part: 'morning' });
    expect(at('2026-11-30T11:00:00.000Z')).toEqual({ day: 'tomorrow', part: 'afternoon' });
    expect(at('2026-11-30T16:59:00.000Z')).toEqual({ day: 'tomorrow', part: 'afternoon' });
    expect(at('2026-11-30T17:00:00.000Z')).toEqual({ day: 'tomorrow', part: 'evening' });
  });
});
