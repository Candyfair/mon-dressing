import type { Suggestion } from '../../domain/engine';
import type { Slot } from '../../domain/types';
import {
  choiceFromSelection,
  chosenOutfit,
  columnLayers,
  currentGarment,
  firstWornIn,
  frozenSuggestion,
  LOCKED_ROWS,
  hasAnyPiece,
  hiddenBottom,
  initialChoice,
  layerStatuses,
  lockedLayers,
  missingPieces,
  moveTo,
  type OutfitChoice,
  nextLayer,
  onePieceShare,
  OTHERS_TILE,
  rowItems,
  rowsIn,
  rowStatuses,
  showRow,
  sortRowStatuses,
  wearsOnePiece,
  tileRows,
  withAddedPieces,
  withChosenOthers,
  withoutOthers,
  withPieceIn,
} from './outfitChoice';

const slots = new Map<string, { slot: Slot }>([
  ['tee', { slot: 'top' }],
  ['shirt', { slot: 'top' }],
  ['dress', { slot: 'onePiece' }],
  ['jeans', { slot: 'bottom' }],
  ['skirt', { slot: 'bottom' }],
  ['jumper', { slot: 'midLayer' }],
  ['cardigan', { slot: 'midLayer' }],
  ['boots', { slot: 'shoes' }],
]);

// No statement piece: nothing to coordinate.
const PLAIN = new Map<string, { statementPiece: boolean }>();

function suggestion(overrides: Partial<Suggestion> = {}): Suggestion {
  return {
    rows: {
      top: ['tee', 'dress', 'shirt'],
      bottom: ['jeans', 'skirt'],
      midLayer: ['jumper'],
      outerLayer: [],
      shoes: ['boots'],
    },
    others: { top: [], bottom: [], midLayer: [], outerLayer: [], shoes: [] },
    proposedRows: { top: true, bottom: true, midLayer: false, outerLayer: false, shoes: true },
    outfit: { top: 'tee', bottom: 'jeans', shoes: 'boots' },
    coordinationBroken: false,
    ...overrides,
  };
}

// A day whose rows have nothing to propose.
function bare(overrides: Partial<Suggestion> = {}): Suggestion {
  return suggestion({
    rows: { top: [], bottom: [], midLayer: [], outerLayer: [], shoes: [] },
    outfit: {},
    ...overrides,
  });
}

// Every garment available.
function statusesOf(choice: OutfitChoice, engine: Suggestion, garments: readonly { slot: Slot }[]) {
  return rowStatuses(choice, engine, slots, garments, () => true);
}

function emptyOf(choice: OutfitChoice, engine: Suggestion) {
  return rowsIn(
    statusesOf(choice, engine, [...slots.values()]),
    'empty',
    'neverAdded',
    'inLaundry',
  );
}

describe('outfit choice', () => {
  it("starts from the engine's outfit, even when it is not first in its row", () => {
    const engine = suggestion({ outfit: { top: 'shirt', bottom: 'skirt', shoes: 'boots' } });
    const choice = initialChoice(engine);
    expect(choice.index).toMatchObject({ top: 2, bottom: 1, shoes: 0 });
    expect(chosenOutfit(choice, engine, slots)).toEqual({
      top: 'shirt',
      bottom: 'skirt',
      shoes: 'boots',
    });
  });

  it('shows only the proposed rows that have garments', () => {
    const choice = initialChoice(suggestion());
    expect(choice.shown).toEqual({
      top: true,
      bottom: true,
      midLayer: false,
      outerLayer: false,
      shoes: true,
    });
  });

  it('hides the bottom under a dress and brings the same bottom back after it', () => {
    const engine = suggestion();
    const onSkirt = moveTo(initialChoice(engine), 'bottom', 1);
    const onDress = moveTo(onSkirt, 'top', 1);
    expect(wearsOnePiece(onDress, engine, slots)).toBe(true);
    expect(chosenOutfit(onDress, engine, slots)).toEqual({ onePiece: 'dress', shoes: 'boots' });
    const backOnTop = moveTo(onDress, 'top', 2);
    expect(chosenOutfit(backOnTop, engine, slots).bottom).toBe('skirt');
  });

  it('starts without a bottom when the first proposal is a dress', () => {
    const engine = suggestion({ outfit: { onePiece: 'dress', shoes: 'boots' } });
    expect(chosenOutfit(initialChoice(engine), engine, slots)).toEqual({
      onePiece: 'dress',
      shoes: 'boots',
    });
  });

  it('waits for a top and a bottom, or a one-piece', () => {
    expect(missingPieces({ top: 'tee', bottom: 'jeans' })).toEqual([]);
    expect(missingPieces({ onePiece: 'dress' })).toEqual([]);
    expect(missingPieces({ top: 'tee' })).toEqual(['bottom']);
    expect(missingPieces({ bottom: 'jeans' })).toEqual(['top']);
    expect(missingPieces({ shoes: 'boots' })).toEqual(['top', 'bottom']);
  });

  it('counts any piece, a layer alone included, as enough to validate', () => {
    expect(hasAnyPiece({})).toBe(false);
    expect(hasAnyPiece({ top: undefined })).toBe(false);
    expect(hasAnyPiece({ midLayer: 'jumper' })).toBe(true);
  });

  it('names the outfit rows the wardrobe has never had a garment for', () => {
    const neverAdded = (engine: Suggestion, garments: readonly { slot: Slot }[]) =>
      rowsIn(statusesOf(initialChoice(engine), engine, garments), 'neverAdded');
    const engine = bare();
    expect(neverAdded(engine, [])).toEqual(['top', 'bottom', 'shoes']);
    expect(neverAdded(engine, [{ slot: 'top' }])).toEqual(['bottom', 'shoes']);
    expect(neverAdded(engine, [{ slot: 'top' }, { slot: 'bottom' }])).toEqual(['shoes']);
    expect(neverAdded(engine, [...slots.values()])).toEqual([]);
    // A one-piece is a top and a bottom; layers are not asked for.
    expect(neverAdded(engine, [{ slot: 'onePiece' }, { slot: 'midLayer' }])).toEqual(['shoes']);
    // Shoes the day does not propose are not asked for.
    const indoor = bare({ proposedRows: { ...engine.proposedRows, shoes: false } });
    expect(neverAdded(indoor, [])).toEqual(['top', 'bottom']);
    expect(statusesOf(initialChoice(indoor), indoor, []).shoes).toBe('notProposed');
  });

  it('says which empty rows have all their garments unavailable', () => {
    const inLaundry = (garments: readonly { slot: Slot; available: boolean }[]) =>
      rowsIn(
        rowStatuses(initialChoice(bare()), bare(), slots, garments, (g) => g.available),
        'inLaundry',
      );
    const garments = [
      { slot: 'top' as const, available: true },
      { slot: 'bottom' as const, available: false },
      { slot: 'bottom' as const, available: false },
    ];
    // Shoes were never added: a silhouette, not the laundry.
    expect(inLaundry(garments)).toEqual(['bottom']);
    // One clean bottom is enough for the row not to be at the laundry.
    expect(inLaundry([...garments, { slot: 'bottom', available: true }])).toEqual([]);
    // A dirty dress lives in the top row: no bottom is at the laundry.
    expect(inLaundry([{ slot: 'onePiece', available: false }])).toEqual(['top']);
    // A clean dress does not hide that every bottom is at the laundry.
    expect(inLaundry([...garments, { slot: 'onePiece', available: true }])).toEqual(['bottom']);
  });

  it('counts the rows with garments to swipe, or no bottom under a dress, as filled', () => {
    const engine = suggestion();
    expect(statusesOf(initialChoice(engine), engine, [...slots.values()])).toEqual(LOCKED_ROWS);
    const onDress = moveTo(initialChoice(engine), 'top', 1);
    expect(statusesOf(onDress, engine, [{ slot: 'onePiece' }]).bottom).toBe('filled');
  });

  it('adds the first layer that has garments, then removes it', () => {
    const engine = suggestion();
    const choice = initialChoice(engine);
    expect(nextLayer(choice, engine)).toBe('midLayer');
    const layered = showRow(choice, 'midLayer', true);
    expect(nextLayer(layered, engine)).toBeNull();
    expect(chosenOutfit(layered, engine, slots).midLayer).toBe('jumper');
  });

  it('closes a row’s loop with the others’ tile, a stop without a piece', () => {
    const base = suggestion();
    const engine = suggestion({
      rows: { ...base.rows, top: ['tee', 'shirt'] },
      others: { ...base.others, top: [{ id: 'dress', reason: 'weather' }] },
    });
    expect(rowItems(engine, 'top')).toEqual(['tee', 'shirt', OTHERS_TILE]);
    expect(rowItems(engine, 'bottom')).toEqual(['jeans', 'skirt']);
    const onTile = moveTo(initialChoice(engine), 'top', 2);
    expect(currentGarment(onTile, engine, 'top')).toBeNull();
    expect(chosenOutfit(onTile, engine, slots)).toEqual({ bottom: 'jeans', shoes: 'boots' });
    // Round the loop, back to the first piece.
    expect(currentGarment(moveTo(onTile, 'top', 3), engine, 'top')).toBe('tee');
  });

  it('offers the others’ tile in place of an empty row that has some', () => {
    const base = suggestion();
    const engine = suggestion({
      rows: { ...base.rows, top: [] },
      others: { ...base.others, top: [{ id: 'shirt', reason: 'activity' }] },
      outfit: { bottom: 'jeans', shoes: 'boots' },
    });
    const choice = initialChoice(engine);
    expect(statusesOf(choice, engine, [...slots.values()]).top).toBe('others');
    expect(missingPieces(chosenOutfit(choice, engine, slots))).toEqual(['top']);
  });

  it('keeps an empty row without other pieces as a plain slot', () => {
    const base = suggestion();
    const engine = suggestion({ rows: { ...base.rows, shoes: [] } });
    const choice = initialChoice(engine);
    expect(emptyOf(choice, engine)).toEqual(['shoes']);
  });

  it('does not count the bottom as empty under a dress', () => {
    const base = suggestion();
    const engine = suggestion({
      rows: { ...base.rows, top: ['dress'], bottom: [] },
      outfit: { onePiece: 'dress', shoes: 'boots' },
    });
    expect(emptyOf(initialChoice(engine), engine)).toEqual([]);
  });

  it('offers a layer that only has other pieces, its tile in the column', () => {
    const base = suggestion();
    const engine = suggestion({
      others: { ...base.others, outerLayer: [{ id: 'cardigan', reason: 'weather' }] },
      proposedRows: { ...base.proposedRows, outerLayer: true },
    });
    const layered = showRow(initialChoice(engine), 'midLayer', true);
    expect(nextLayer(layered, engine)).toBe('outerLayer');
    const statuses = layerStatuses(layered, engine, [...slots.values()], () => true);
    expect(statuses).toEqual({ midLayer: 'shown', outerLayer: 'others' });
    expect(columnLayers(statuses)).toEqual(['midLayer', 'outerLayer']);
  });

  it('says a layer the weather asks for is at the laundry', () => {
    const base = suggestion();
    const engine = suggestion({
      rows: { ...base.rows, midLayer: [] },
      proposedRows: { ...base.proposedRows, midLayer: true },
    });
    const choice = initialChoice(engine);
    const garments = [...slots.values()];
    expect(layerStatuses(choice, engine, garments, () => false).midLayer).toBe('inLaundry');
    // Not asked for by the weather, or no such garment: nothing.
    expect(layerStatuses(choice, suggestion(), garments, () => false).midLayer).toBe('none');
    expect(layerStatuses(choice, engine, [], () => false).midLayer).toBe('none');
    expect(lockedLayers(choice)).toEqual({ midLayer: 'none', outerLayer: 'none' });
  });

  it('follows the swipe between a top and a one-piece, around the loop', () => {
    const onePieces = [false, true, false];
    expect(onePieceShare(0, onePieces)).toBe(0);
    expect(onePieceShare(0.25, onePieces)).toBe(0.25);
    expect(onePieceShare(1, onePieces)).toBe(1);
    expect(onePieceShare(1.5, onePieces)).toBe(0.5);
    expect(onePieceShare(-2, onePieces)).toBe(1);
    expect(onePieceShare(4, onePieces)).toBe(1);
    expect(onePieceShare(1, [])).toBe(0);
  });
});

describe('frozen outfit', () => {
  it('draws the validated outfit with one piece per row and nothing to add', () => {
    const frozen = frozenSuggestion({
      selection: { onePiece: 'dress', midLayer: 'jumper', shoes: 'boots' },
      hiddenBottom: null,
    });
    const choice = initialChoice(frozen);

    expect(frozen.rows).toEqual({
      top: ['dress'],
      bottom: [],
      midLayer: ['jumper'],
      outerLayer: [],
      shoes: ['boots'],
    });
    expect(chosenOutfit(choice, frozen, slots)).toEqual({
      onePiece: 'dress',
      midLayer: 'jumper',
      shoes: 'boots',
    });
    expect(nextLayer(choice, frozen)).toBeNull();
    expect(emptyOf(choice, frozen)).toEqual([]);
  });

  it('goes back to the validated pieces on the engine rows after an undo', () => {
    const choice = choiceFromSelection(
      suggestion(),
      {
        selection: { top: 'shirt', bottom: 'skirt', midLayer: 'jumper' },
        hiddenBottom: null,
      },
      PLAIN,
    );

    expect(chosenOutfit(choice, suggestion(), slots)).toEqual({
      top: 'shirt',
      bottom: 'skirt',
      midLayer: 'jumper',
    });
  });

  it('falls back to the engine where a validated piece is no longer offered', () => {
    const choice = choiceFromSelection(
      suggestion(),
      {
        selection: { top: 'gone', bottom: 'skirt', shoes: 'boots' },
        hiddenBottom: null,
      },
      PLAIN,
    );

    expect(chosenOutfit(choice, suggestion(), slots)).toEqual({
      top: 'tee',
      bottom: 'skirt',
      shoes: 'boots',
    });
  });

  it('keeps a layer of the outfit on another piece when its own is gone', () => {
    const engine = suggestion({ rows: { ...suggestion().rows, midLayer: ['jumper', 'cardigan'] } });
    const choice = choiceFromSelection(
      engine,
      { selection: { top: 'tee', bottom: 'jeans', midLayer: 'gone' }, hiddenBottom: null },
      PLAIN,
    );

    // The engine did not propose a layer today; the user had added one.
    expect(chosenOutfit(choice, engine, slots)).toMatchObject({ midLayer: 'jumper' });
  });

  it('refills a row without a second statement piece next to the pieces kept', () => {
    const statements = new Map([
      ['tee', { statementPiece: true }],
      ['dress', { statementPiece: true }],
      ['jumper', { statementPiece: true }],
    ]);
    const choice = choiceFromSelection(
      suggestion({ proposedRows: { ...suggestion().proposedRows, midLayer: true } }),
      { selection: { onePiece: 'gone', midLayer: 'jumper', shoes: 'boots' }, hiddenBottom: null },
      statements,
    );

    // The tee and the dress would be a second statement piece next to the jumper.
    expect(chosenOutfit(choice, suggestion(), slots)).toEqual({
      top: 'shirt',
      bottom: 'jeans',
      midLayer: 'jumper',
      shoes: 'boots',
    });
  });

  it('keeps the bottom under a validated dress, not worn, and brings it back after an undo', () => {
    const engine = suggestion();
    const underDress = moveTo(moveTo(initialChoice(engine), 'bottom', 1), 'top', 1);
    const kept = {
      selection: chosenOutfit(underDress, engine, slots),
      hiddenBottom: hiddenBottom(underDress, engine, slots),
    };
    expect(kept).toEqual({
      selection: { onePiece: 'dress', shoes: 'boots' },
      hiddenBottom: 'skirt',
    });

    const frozen = frozenSuggestion(kept);
    const frozenChoice = initialChoice(frozen);
    expect(frozen.rows.bottom).toEqual(['skirt']);
    expect(wearsOnePiece(frozenChoice, frozen, slots)).toBe(true);
    expect(chosenOutfit(frozenChoice, frozen, slots)).toEqual(kept.selection);

    // After the undo, swiping the dress away shows the skirt again.
    const undone = moveTo(choiceFromSelection(engine, kept, PLAIN), 'top', 2);
    expect(chosenOutfit(undone, engine, slots)).toEqual({
      top: 'shirt',
      bottom: 'skirt',
      shoes: 'boots',
    });
  });

  it('keeps no bottom when the outfit has no dress', () => {
    const engine = suggestion();
    expect(hiddenBottom(initialChoice(engine), engine, slots)).toBeNull();
  });
});

describe('the piece worn, added at the evening sort', () => {
  const proposed = { top: true, bottom: true, shoes: true };

  it('offers to add the piece worn in each empty row the engine asked for', () => {
    expect(sortRowStatuses({ top: 'tee' }, proposed)).toEqual({
      top: 'filled',
      bottom: 'empty',
      shoes: 'empty',
    });
    // Indoors, the engine asks for no shoes: no silhouette for them.
    expect(sortRowStatuses({ top: 'tee' }, { ...proposed, shoes: false }).shoes).toBe(
      'notProposed',
    );
  });

  it('counts a one-piece as the top and the bottom', () => {
    expect(sortRowStatuses({ onePiece: 'dress', shoes: 'boots' }, proposed)).toEqual({
      top: 'filled',
      bottom: 'filled',
      shoes: 'filled',
    });
  });

  it('takes the first piece saved for the row since the burst add opened', () => {
    const since = new Date('2026-11-23T20:00:00Z');
    const at = (time: string) => new Date(`2026-11-23T${time}Z`);
    const garments = [
      { id: 'old', slot: 'bottom' as const, createdAt: at('19:00:00') },
      { id: 'second', slot: 'bottom' as const, createdAt: at('20:02:00') },
      { id: 'shoes', slot: 'shoes' as const, createdAt: at('20:00:30') },
      { id: 'first', slot: 'bottom' as const, createdAt: at('20:01:00') },
    ];
    expect(firstWornIn(garments, 'bottom', since)?.id).toBe('first');
    expect(firstWornIn(garments, 'top', since)).toBeNull();
    // A dress covers the bottom too.
    const dress = { id: 'dress', slot: 'onePiece' as const, createdAt: at('20:03:00') };
    expect(firstWornIn([dress], 'bottom', since)?.id).toBe('dress');
  });

  it('puts the piece added first in its row, which joins the outfit', () => {
    const kept = frozenSuggestion({ selection: { top: 'tee' }, hiddenBottom: null });
    const added = withAddedPieces(kept, ['jeans'], slots);
    expect(added.rows.bottom).toEqual(['jeans']);
    expect(added.proposedRows.bottom).toBe(true);
    const choice = choiceFromSelection(
      added,
      {
        selection: { top: 'tee', bottom: 'jeans' },
        hiddenBottom: null,
      },
      PLAIN,
    );
    expect(chosenOutfit(choice, added, slots)).toEqual({ top: 'tee', bottom: 'jeans' });
    // Already offered: it moves to the front, once.
    expect(withAddedPieces(suggestion(), ['skirt'], slots).rows.bottom).toEqual(['skirt', 'jeans']);
    // A dress sits in the top row.
    expect(withAddedPieces(kept, ['dress'], slots).rows.top).toEqual(['dress', 'tee']);
  });

  it('takes a piece chosen among the others out of them', () => {
    const base = suggestion();
    const engine = suggestion({
      others: { ...base.others, bottom: [{ id: 'skirt', reason: 'occasion' }] },
      rows: { ...base.rows, bottom: ['jeans'] },
    });
    const added = withChosenOthers(engine, ['skirt']);
    expect(added.rows.bottom).toEqual(['skirt', 'jeans']);
    expect(added.others.bottom).toEqual([]);
    expect(added.proposedRows.bottom).toBe(true);
  });

  it('starts the sort on the probable outfit only, without refilling a row', () => {
    // The top was left on the tile: no top in the probable outfit.
    const engine = suggestion();
    const sort = { refill: false };
    const choice = choiceFromSelection(
      engine,
      { selection: { bottom: 'skirt', shoes: 'boots' }, hiddenBottom: null },
      PLAIN,
      sort,
    );
    expect(chosenOutfit(choice, engine, slots)).toEqual({ bottom: 'skirt', shoes: 'boots' });
    expect(sortRowStatuses({ bottom: 'skirt', shoes: 'boots' }, engine.proposedRows).top).toBe(
      'empty',
    );
    // A dress keeps the bottom row under it as it was.
    const dressed = choiceFromSelection(
      engine,
      { selection: { onePiece: 'dress', shoes: 'boots' }, hiddenBottom: null },
      PLAIN,
      sort,
    );
    expect(dressed.shown.bottom).toBe(true);
    expect(chosenOutfit(dressed, engine, slots)).toEqual({ onePiece: 'dress', shoes: 'boots' });
    // A worn top the rows no longer offer: no other top in its place.
    const gone = choiceFromSelection(
      engine,
      { selection: { top: 'linen', bottom: 'jeans' }, hiddenBottom: null },
      PLAIN,
      sort,
    );
    expect(chosenOutfit(gone, engine, slots)).toEqual({ bottom: 'jeans' });
    // Off the sort, the same row is refilled.
    expect(
      chosenOutfit(
        choiceFromSelection(
          engine,
          { selection: { top: 'linen', bottom: 'jeans' }, hiddenBottom: null },
          PLAIN,
        ),
        engine,
        slots,
      ).top,
    ).toBe('tee');
  });

  it('offers no tile at the evening sort', () => {
    const base = suggestion();
    const engine = suggestion({
      others: { ...base.others, shoes: [{ id: 'sandals', reason: 'weather' }] },
    });
    expect(rowItems(engine, 'shoes')).toEqual(['boots', OTHERS_TILE]);
    expect(rowItems(withoutOthers(engine), 'shoes')).toEqual(['boots']);
  });

  it('does not bring back a chosen piece the engine no longer leaves out', () => {
    // Sent to the laundry by the day fan: neither in the rows nor the others.
    const engine = suggestion();
    expect(withChosenOthers(engine, ['cardigan'])).toEqual(engine);
  });

  it('keeps a row on the tile when the choice is rebuilt', () => {
    const base = suggestion();
    const engine = suggestion({
      others: { ...base.others, shoes: [{ id: 'sandals', reason: 'weather' }] },
    });
    const onTile = moveTo(initialChoice(engine), 'shoes', 1);
    expect(tileRows(onTile, engine)).toEqual(['shoes']);
    const kept = { selection: { top: 'shirt', bottom: 'jeans' }, hiddenBottom: null };
    const rebuilt = choiceFromSelection(engine, { ...kept, onTile: ['shoes'] }, PLAIN);
    expect(rebuilt.shown.shoes).toBe(true);
    expect(currentGarment(rebuilt, engine, 'shoes')).toBeNull();
    expect(currentGarment(rebuilt, engine, 'top')).toBe('shirt');
    // Without others left, the row goes back to a piece as before.
    const bareShoes = choiceFromSelection(base, { ...kept, onTile: ['shoes'] }, PLAIN);
    expect(bareShoes.shown.shoes).toBe(false);
  });

  it('takes the row of a chosen piece off the tile', () => {
    const kept = {
      selection: { top: 'tee' },
      hiddenBottom: null,
      onTile: ['bottom', 'shoes'] as const,
    };
    expect(withPieceIn(kept, { id: 'skirt', slot: 'bottom' }).onTile).toEqual(['shoes']);
  });

  it('puts a chosen piece in its row, the others as they were', () => {
    const kept = { selection: { top: 'tee', bottom: 'jeans', shoes: 'boots' }, hiddenBottom: null };
    expect(withPieceIn(kept, { id: 'skirt', slot: 'bottom' })).toEqual({
      selection: { top: 'tee', bottom: 'skirt', shoes: 'boots' },
      hiddenBottom: null,
    });
    // A dress keeps the bottom it covers, a top brings it back.
    const dressed = withPieceIn(kept, { id: 'dress', slot: 'onePiece' });
    expect(dressed).toEqual({
      selection: { onePiece: 'dress', shoes: 'boots' },
      hiddenBottom: 'jeans',
    });
    expect(withPieceIn(dressed, { id: 'shirt', slot: 'top' })).toEqual({
      selection: { top: 'shirt', bottom: 'jeans', shoes: 'boots' },
      hiddenBottom: null,
    });
  });

  it('leaves the suggestion as it is without a piece added', () => {
    const shown = suggestion();
    expect(withAddedPieces(shown, [], slots)).toBe(shown);
  });
});
