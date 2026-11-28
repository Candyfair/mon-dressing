import { isActive, type StatusPiece, statusAction, statusMenu } from '.';

function piece(overrides: Partial<StatusPiece> = {}): StatusPiece {
  return { slot: 'top', location: 'stored', toIron: false, isFavorite: false, ...overrides };
}

const ON = { airingEnabled: true };

describe('statusMenu', () => {
  it('offers the Wardrobe statuses but « Ranger » to a stored piece, highlighting none', () => {
    expect(statusMenu(piece(), ON)).toEqual({
      options: ['favorite', 'airing', 'dirty', 'drying', 'onDryingRack', 'toIron'],
      selected: null,
    });
  });

  it('offers « Ranger » to a piece elsewhere, and highlights its place', () => {
    expect(statusMenu(piece({ location: 'airing', toIron: true, isFavorite: true }), ON)).toEqual({
      options: ['favorite', 'airing', 'dirty', 'stored', 'drying', 'onDryingRack', 'toIron'],
      selected: 'airing',
    });
  });

  it('highlights « À repasser » before « Favori » for a stored piece', () => {
    expect(statusMenu(piece({ toIron: true, isFavorite: true }), ON).selected).toBe('toIron');
    expect(statusMenu(piece({ isFavorite: true }), ON).selected).toBe('favorite');
  });

  it('offers shoes the favourite, airing and the wardrobe only', () => {
    expect(statusMenu(piece({ slot: 'shoes' }), ON).options).toEqual(['favorite', 'airing']);
    expect(statusMenu(piece({ slot: 'shoes', location: 'airing' }), ON)).toEqual({
      options: ['favorite', 'airing', 'stored'],
      selected: 'airing',
    });
  });

  it('hides « Aérer » once airing is turned off, not before it is asked', () => {
    expect(statusMenu(piece(), { airingEnabled: false }).options).not.toContain('airing');
    expect(statusMenu(piece(), { airingEnabled: null }).options).toContain('airing');
  });

  it('highlights nothing it does not offer', () => {
    const aired = piece({ location: 'airing' });
    expect(statusMenu(aired, { airingEnabled: false })).toEqual({
      options: ['favorite', 'dirty', 'stored', 'drying', 'onDryingRack', 'toIron'],
      selected: null,
    });
  });
});

describe('isActive', () => {
  it('never counts the wardrobe as a status', () => {
    expect(isActive(piece(), 'stored')).toBe(false);
    expect(isActive(piece({ location: 'dirty' }), 'dirty')).toBe(true);
  });
});

describe('statusAction', () => {
  it('sets a status the piece does not have, from the given source', () => {
    const tee = piece();
    expect(statusAction(tee, statusMenu(tee, ON), 'dirty', 'today')).toEqual({
      type: 'lifecycle',
      command: { type: 'setStatus', status: 'dirty', source: 'today' },
    });
  });

  it('removes an active status', () => {
    const aired = piece({ location: 'airing', toIron: true });
    const menu = statusMenu(aired, ON);
    expect(statusAction(aired, menu, 'airing', 'today')).toEqual({
      type: 'lifecycle',
      command: { type: 'clearStatus', status: 'airing', source: 'today' },
    });
    expect(statusAction(aired, menu, 'toIron', 'today')).toEqual({
      type: 'lifecycle',
      command: { type: 'clearStatus', status: 'toIron', source: 'today' },
    });
  });

  it('puts a piece back in the wardrobe with « Ranger »', () => {
    const dried = piece({ location: 'onDryingRack' });
    expect(statusAction(dried, statusMenu(dried, ON), 'stored', 'today')).toEqual({
      type: 'lifecycle',
      command: { type: 'setStatus', status: 'stored', source: 'today' },
    });
  });

  it('toggles the favourite mark', () => {
    const tee = piece();
    const loved = piece({ isFavorite: true });
    expect(statusAction(tee, statusMenu(tee, ON), 'favorite', 'today')).toEqual({
      type: 'favorite',
      isFavorite: true,
    });
    expect(statusAction(loved, statusMenu(loved, ON), 'favorite', 'today')).toEqual({
      type: 'favorite',
      isFavorite: false,
    });
  });

  it('refuses an option the fan did not offer', () => {
    const shoes = piece({ slot: 'shoes' });
    expect(statusAction(shoes, statusMenu(shoes, ON), 'dirty', 'today')).toBeNull();
  });
});
