import {
  coordinatedStart,
  type EngineGarment,
  type LayerSlot,
  type OutfitSelection,
  ROW_SLOTS,
  rowOf,
  type RowSlot,
  slotInRow,
  type Suggestion,
} from '../../domain/engine';
import type { Slot } from '../../domain/types';
import { loopIndex } from '../../ui/loopIndex';

/**
 * What the user has chosen on Today, on top of the engine's suggestion: the
 * garment shown in each row and the rows that are part of the outfit. The
 * user's choice wins over the engine (SPEC §7); a row keeps its position
 * while hidden, so the bottom comes back after a dress.
 */
export interface OutfitChoice {
  // Position in `rowItems(suggestion, row)`: a piece, or the others' tile.
  index: Readonly<Record<RowSlot, number>>;
  shown: Readonly<Record<RowSlot, boolean>>;
}

/**
 * The tile closing a row's loop, after its last piece: « Voir les N autres »
 * (SPEC §9.3). A symbol: never mistaken for a garment id, and the same at
 * every render, which the carousel compares.
 */
export const OTHERS_TILE: unique symbol = Symbol('othersTile');
export type RowItem = string | typeof OTHERS_TILE;

/** What a row's carousel goes through: its pieces, then the tile if any. */
export function rowItems(suggestion: Suggestion, row: RowSlot): readonly RowItem[] {
  const ids = suggestion.rows[row];
  return suggestion.others[row].length > 0 ? [...ids, OTHERS_TILE] : ids;
}

export type GarmentSlots = ReadonlyMap<string, Pick<EngineGarment, 'slot'>>;

const LAYERS: readonly LayerSlot[] = ['midLayer', 'outerLayer'];

function mapRows<T>(make: (row: RowSlot) => T): Record<RowSlot, T> {
  return Object.fromEntries(ROW_SLOTS.map((row) => [row, make(row)])) as Record<RowSlot, T>;
}

/** The engine's default outfit as a starting choice. */
export function initialChoice(suggestion: Suggestion): OutfitChoice {
  const { rows, outfit, proposedRows } = suggestion;
  return {
    index: mapRows((row) => {
      const id = row === 'top' ? (outfit.top ?? outfit.onePiece) : outfit[row];
      return Math.max(0, id === undefined ? 0 : rows[row].indexOf(id));
    }),
    shown: mapRows((row) => proposedRows[row] && rows[row].length > 0),
  };
}

/**
 * A validated outfit as Today keeps it: what was worn, and the bottom a dress
 * was hiding, which is not worn but comes back when the dress is swiped away.
 */
export interface KeptOutfit {
  selection: OutfitSelection;
  hiddenBottom: string | null;
  // Rows left on the others' tile: no piece in the selection, yet part of
  // what is shown, and kept there when the choice is rebuilt.
  onTile?: readonly RowSlot[];
}

/** The garment a kept outfit puts in a row: a one-piece sits in the top row. */
function selectedIn({ selection, hiddenBottom }: KeptOutfit, row: RowSlot): string | undefined {
  switch (row) {
    case 'top':
      return selection.top ?? selection.onePiece;
    case 'bottom':
      return (
        selection.bottom ??
        (selection.onePiece === undefined ? undefined : (hiddenBottom ?? undefined))
      );
    case 'midLayer':
    case 'outerLayer':
    case 'shoes':
      return selection[row];
    default: {
      const never: never = row;
      return never;
    }
  }
}

/**
 * A kept outfit with `garment` in its row, the other rows as they were: a
 * dress keeps the bottom it covers under it, a top put back on brings it back.
 */
export function withPieceIn(
  kept: KeptOutfit,
  garment: Pick<EngineGarment, 'id' | 'slot'>,
): KeptOutfit {
  const row = rowOf(garment);
  // Its row now shows the piece, no longer the tile.
  const onTile = kept.onTile?.filter((other) => other !== row);
  return { ...placedIn(kept, garment), ...(onTile ? { onTile } : {}) };
}

function placedIn(
  { selection, hiddenBottom }: KeptOutfit,
  garment: Pick<EngineGarment, 'id' | 'slot'>,
): KeptOutfit {
  const next: OutfitSelection = { ...selection };
  switch (garment.slot) {
    case 'onePiece': {
      const covered = next.bottom ?? hiddenBottom;
      delete next.top;
      delete next.bottom;
      next.onePiece = garment.id;
      return { selection: next, hiddenBottom: covered };
    }
    case 'top': {
      const back = next.onePiece === undefined ? next.bottom : (hiddenBottom ?? undefined);
      delete next.onePiece;
      next.top = garment.id;
      if (back !== undefined) next.bottom = back;
      return { selection: next, hiddenBottom: null };
    }
    case 'bottom':
    case 'midLayer':
    case 'outerLayer':
    case 'shoes':
      next[garment.slot] = garment.id;
      return { selection: next, hiddenBottom };
    default: {
      const never: never = garment.slot;
      return never;
    }
  }
}

/** The bottom a dress hides in a choice, to keep under the validated dress. */
export function hiddenBottom(
  choice: OutfitChoice,
  suggestion: Suggestion,
  slots: GarmentSlots,
): string | null {
  return wearsOnePiece(choice, suggestion, slots) && choice.shown.bottom
    ? currentGarment(choice, suggestion, 'bottom')
    : null;
}

/**
 * The validated outfit as a suggestion of one piece per row: Today draws it
 * like any outfit, with nothing else to swipe to (SPEC §7, frozen for the day).
 */
export function frozenSuggestion(kept: KeptOutfit): Suggestion {
  const rows = mapRows((row): readonly string[] => {
    const id = selectedIn(kept, row);
    return id === undefined ? [] : [id];
  });
  return {
    rows,
    others: mapRows(() => []),
    proposedRows: mapRows((row) => rows[row].length > 0),
    outfit: kept.selection,
    coordinationBroken: false,
  };
}

/**
 * A choice that shows a kept outfit on the engine's rows (after an undone
 * validation, or a piece sent away by the day fan): each row goes to its
 * piece when it still offers it, else starts as the engine proposes, without
 * a second statement piece next to the pieces kept; the bottom a dress hid
 * is back under it.
 */
export function choiceFromSelection(
  suggestion: Suggestion,
  kept: KeptOutfit,
  garments: ReadonlyMap<string, Pick<EngineGarment, 'statementPiece'>>,
  // False at the evening sort (design spec 04): it shows what was worn and
  // nothing else, so a top or bottom whose piece is not offered is not
  // refilled by the engine, which would count a wear that never happened:
  // it offers « Ajouter la pièce portée ». A bottom under a dress stays.
  { refill = true }: { refill?: boolean } = {},
): OutfitChoice {
  const start = initialChoice(suggestion);
  const index = { ...start.index };
  const shown = { ...start.shown };
  const refilled: RowSlot[] = [];
  for (const row of ROW_SLOTS) {
    if (kept.onTile?.includes(row) && suggestion.others[row].length > 0) {
      // Still on the tile, which closes the row's loop.
      index[row] = suggestion.rows[row].length;
      shown[row] = true;
      continue;
    }
    const id = selectedIn(kept, row);
    const position = id === undefined ? -1 : suggestion.rows[row].indexOf(id);
    if (position >= 0) {
      index[row] = position;
      shown[row] = true;
    } else if (
      !refill &&
      (row === 'top' || (row === 'bottom' && kept.selection.onePiece === undefined))
    ) {
      shown[row] = false;
    } else if (id === undefined && row !== 'top' && row !== 'bottom') {
      // A layer or shoes left out of the outfit stay out.
      shown[row] = false;
    } else if ((id !== undefined || shown[row]) && suggestion.rows[row].length > 0) {
      // Its piece is gone: a row of the outfit stays, on another piece.
      shown[row] = true;
      refilled.push(row);
    }
  }
  // The worn pieces still offered, then each row refilled in turn.
  const keptIds = Object.values(kept.selection).filter((id) =>
    ROW_SLOTS.some((row) => suggestion.rows[row].includes(id)),
  );
  for (const row of refilled) {
    const ids = suggestion.rows[row];
    index[row] = coordinatedStart(ids, index[row], keptIds, garments);
    const id = ids[index[row]];
    if (id !== undefined) keptIds.push(id);
  }
  return { ...start, index, shown };
}

/** The garment at a row's position, shown or not; none on the others' tile. */
export function currentGarment(
  choice: OutfitChoice,
  suggestion: Suggestion,
  row: RowSlot,
): string | null {
  const items = rowItems(suggestion, row);
  const item = items[loopIndex(choice.index[row], items.length)];
  return typeof item === 'string' ? item : null;
}

/** The rows of the outfit shown on the others' tile, not on a piece. */
export function tileRows(choice: OutfitChoice, suggestion: Suggestion): RowSlot[] {
  return ROW_SLOTS.filter(
    (row) =>
      choice.shown[row] &&
      suggestion.others[row].length > 0 &&
      currentGarment(choice, suggestion, row) === null,
  );
}

/** The garment a row currently shows, whether or not a dress hides it. */
function garmentAt(choice: OutfitChoice, suggestion: Suggestion, row: RowSlot): string | null {
  return choice.shown[row] ? currentGarment(choice, suggestion, row) : null;
}

/** A one-piece in the top row takes the bottom's place. */
export function wearsOnePiece(
  choice: OutfitChoice,
  suggestion: Suggestion,
  slots: GarmentSlots,
): boolean {
  const top = garmentAt(choice, suggestion, 'top');
  return top !== null && slots.get(top)?.slot === 'onePiece';
}

/**
 * How much of a one-piece a looping row shows at a position between two
 * pieces, from 0 to 1: the bottom fades out as a dress arrives. Worklet.
 */
export function onePieceShare(position: number, onePieces: readonly boolean[]): number {
  'worklet';
  const count = onePieces.length;
  if (count === 0) return 0;
  const at = (index: number) => (onePieces[loopIndex(index, count)] ? 1 : 0);
  const before = Math.floor(position);
  const progress = position - before;
  return at(before) * (1 - progress) + at(before + 1) * progress;
}

/** The garment of a row as part of the outfit: none for a bottom under a dress. */
export function chosenGarment(
  choice: OutfitChoice,
  suggestion: Suggestion,
  slots: GarmentSlots,
  row: RowSlot,
): string | null {
  if (row === 'bottom' && wearsOnePiece(choice, suggestion, slots)) {
    return null;
  }
  return garmentAt(choice, suggestion, row);
}

/** The outfit as the engine and the database name it, slot by slot. */
export function chosenOutfit(
  choice: OutfitChoice,
  suggestion: Suggestion,
  slots: GarmentSlots,
): OutfitSelection {
  const outfit: OutfitSelection = {};
  for (const row of ROW_SLOTS) {
    const id = chosenGarment(choice, suggestion, slots, row);
    const garment = id === null ? undefined : slots.get(id);
    if (id !== null && garment) {
      outfit[slotInRow(row, garment)] = id;
    }
  }
  return outfit;
}

export type RequiredPiece = 'top' | 'bottom';

/** What "Je porte cette tenue" waits for: a top and a bottom, or a one-piece. */
export function missingPieces(outfit: OutfitSelection): RequiredPiece[] {
  if (outfit.onePiece !== undefined) return [];
  return (['top', 'bottom'] as const).filter((piece) => outfit[piece] === undefined);
}

/** At least one piece, whatever it is: enough to validate the outfit (SPEC §7). */
export function hasAnyPiece(outfit: OutfitSelection): boolean {
  return Object.values(outfit).some((id) => id !== undefined);
}

/**
 * The left column, from the top (Couche 1, Couche 2): the layers shown, and
 * those the weather asks for with nothing to show (SPEC §9.3).
 */
export function columnLayers(status: Readonly<Record<LayerSlot, LayerStatus>>): LayerSlot[] {
  return LAYERS.filter((row) => status[row] !== 'none');
}

/**
 * A layer the user can still add: it has pieces for the day, or else other
 * pieces, which the add button then opens (SPEC §9.3).
 */
export function nextLayer(choice: OutfitChoice, suggestion: Suggestion): LayerSlot | null {
  return (
    LAYERS.find(
      (row) =>
        !choice.shown[row] &&
        (suggestion.rows[row].length > 0 || suggestion.others[row].length > 0),
    ) ?? null
  );
}

/**
 * The rows of the default outfit (design spec 03): what « Encore… » counts,
 * a missing silhouette stands for and the laundry slot stands in for.
 */
export const OUTFIT_ROWS = ['top', 'bottom', 'shoes'] as const;
export type OutfitRow = (typeof OUTFIT_ROWS)[number];

// The garments that cover a row's need (« Encore… »): a one-piece stands for
// a top and a bottom, though it is shown in the top row only (`rowOf`).
const ROW_COVERS: Record<OutfitRow, readonly Slot[]> = {
  top: ['top', 'onePiece'],
  bottom: ['bottom', 'onePiece'],
  shoes: ['shoes'],
};

/** Rows of the default outfit with nothing to show. */
function emptyRows(choice: OutfitChoice, suggestion: Suggestion, slots: GarmentSlots): OutfitRow[] {
  return OUTFIT_ROWS.filter(
    (row) =>
      suggestion.proposedRows[row] &&
      suggestion.rows[row].length === 0 &&
      !(row === 'bottom' && wearsOnePiece(choice, suggestion, slots)),
  );
}

/**
 * What a row of the default outfit shows (design spec 03):
 * - `filled`: garments to swipe, or no bottom under a one-piece;
 * - `notProposed`: the day does not ask for it (shoes indoors);
 * - `neverAdded`: no garment that would do, wherever it is: a silhouette,
 *   named in « Encore 1 haut, 1 bas… »;
 * - `inLaundry`: the row's garments are all unavailable (dirty, drying, to
 *   iron…, AR4): « Tous vos bas sont à laver ? », not a silhouette;
 * - `others`: none suits the day, but some were left out by their usages:
 *   the « Voir les N autres » tile in place of the silhouette (SPEC §9.3);
 * - `empty`: none suits the day: a silhouette.
 */
export type RowStatus = 'filled' | 'notProposed' | 'neverAdded' | 'inLaundry' | 'others' | 'empty';
export type RowStatuses = Record<OutfitRow, RowStatus>;

export function rowStatuses<G extends Pick<EngineGarment, 'slot'>>(
  choice: OutfitChoice,
  suggestion: Suggestion,
  slots: GarmentSlots,
  garments: Iterable<G>,
  isAvailable: (garment: G) => boolean,
): RowStatuses {
  const all = Array.from(garments);
  const empty = emptyRows(choice, suggestion, slots);
  const status = (row: OutfitRow): RowStatus => {
    if (!suggestion.proposedRows[row]) return 'notProposed';
    if (!empty.includes(row)) return 'filled';
    // A one-piece covers the bottom's need, but lives in the top row.
    if (!all.some((garment) => ROW_COVERS[row].includes(garment.slot))) return 'neverAdded';
    if (suggestion.others[row].length > 0) return 'others';
    return allUnavailable(all, row, isAvailable) ? 'inLaundry' : 'empty';
  };
  return { top: status('top'), bottom: status('bottom'), shoes: status('shoes') };
}

/** A row has garments, and none of them is available. */
function allUnavailable<G extends Pick<EngineGarment, 'slot'>>(
  garments: readonly G[],
  row: RowSlot,
  isAvailable: (garment: G) => boolean,
): boolean {
  const own = garments.filter((garment) => rowOf(garment) === row);
  return own.length > 0 && !own.some(isAvailable);
}

/**
 * What a layer of the left column shows (SPEC §9.3): its piece; for a layer
 * the weather asks for and nothing suits, the others' tile, or the laundry
 * slot when all its garments are unavailable; else nothing (not asked for,
 * removed by the user, or no garment of the kind).
 */
export type LayerStatus = 'shown' | 'others' | 'inLaundry' | 'none';

export function layerStatuses<G extends Pick<EngineGarment, 'slot'>>(
  choice: OutfitChoice,
  suggestion: Suggestion,
  garments: Iterable<G>,
  isAvailable: (garment: G) => boolean,
): Record<LayerSlot, LayerStatus> {
  const all = Array.from(garments);
  const status = (row: LayerSlot): LayerStatus => {
    if (choice.shown[row]) return 'shown';
    if (!suggestion.proposedRows[row] || suggestion.rows[row].length > 0) return 'none';
    if (suggestion.others[row].length > 0) return 'others';
    return allUnavailable(all, row, isAvailable) ? 'inLaundry' : 'none';
  };
  return { midLayer: status('midLayer'), outerLayer: status('outerLayer') };
}

/** The validated outfit: nothing to say about its layers beyond its own. */
export function lockedLayers(choice: OutfitChoice): Record<LayerSlot, LayerStatus> {
  return {
    midLayer: choice.shown.midLayer ? 'shown' : 'none',
    outerLayer: choice.shown.outerLayer ? 'shown' : 'none',
  };
}

/** The validated outfit: nothing to say about its rows. */
export const LOCKED_ROWS: RowStatuses = { top: 'filled', bottom: 'filled', shoes: 'filled' };

/** The rows in one of these states, in the outfit's order. */
export function rowsIn(statuses: RowStatuses, ...wanted: readonly RowStatus[]): OutfitRow[] {
  return OUTFIT_ROWS.filter((row) => wanted.includes(statuses[row]));
}

export function showRow(choice: OutfitChoice, row: RowSlot, shown: boolean): OutfitChoice {
  return { ...choice, shown: { ...choice.shown, [row]: shown } };
}

export function moveTo(choice: OutfitChoice, row: RowSlot, index: number): OutfitChoice {
  return { ...choice, index: { ...choice.index, [row]: index } };
}

/**
 * The evening sort's rows (design spec 04): a row the outfit fills shows its
 * piece; an empty one offers « Ajouter la pièce portée » when the engine asked
 * for it that day (no shoes indoors, Candice, 23/11/2026).
 */
export function sortRowStatuses(
  outfit: OutfitSelection,
  proposedRows: Readonly<Record<OutfitRow, boolean>>,
): RowStatuses {
  const status = (row: OutfitRow): RowStatus => {
    if (ROW_COVERS[row].some((slot) => outfit[slot] !== undefined)) return 'filled';
    return proposedRows[row] ? 'empty' : 'notProposed';
  };
  return { top: status('top'), bottom: status('bottom'), shoes: status('shoes') };
}

/**
 * The piece added for a row at the evening sort: the first garment saved
 * since `since` that covers it (a one-piece covers the top and the bottom).
 */
export function firstWornIn<G extends Pick<EngineGarment, 'id' | 'slot' | 'createdAt'>>(
  garments: Iterable<G>,
  row: OutfitRow,
  since: Date,
): G | null {
  let first: G | null = null;
  for (const garment of garments) {
    if (!ROW_COVERS[row].includes(garment.slot)) continue;
    if (garment.createdAt.getTime() < since.getTime()) continue;
    if (first === null || garment.createdAt.getTime() < first.createdAt.getTime()) first = garment;
  }
  return first;
}

/**
 * A suggestion with the pieces added at the evening sort: each comes first in
 * its row, which is now part of the outfit, and leaves the others.
 */
export function withAddedPieces(
  suggestion: Suggestion,
  added: readonly string[],
  slots: GarmentSlots,
): Suggestion {
  if (added.length === 0) return suggestion;
  const rows = { ...suggestion.rows };
  const others = { ...suggestion.others };
  const proposedRows = { ...suggestion.proposedRows };
  for (const id of added) {
    const garment = slots.get(id);
    if (!garment) continue;
    const row = rowOf(garment);
    rows[row] = [id, ...rows[row].filter((other) => other !== id)];
    others[row] = others[row].filter((other) => other.id !== id);
    proposedRows[row] = true;
  }
  return { ...suggestion, rows, others, proposedRows };
}

/** The row whose other pieces hold `id`, if any. */
export function otherRowOf(suggestion: Suggestion, id: string): RowSlot | undefined {
  return ROW_SLOTS.find((row) => suggestion.others[row].some((other) => other.id === id));
}

/**
 * A suggestion with the pieces chosen among the others (SPEC §9.3): each one
 * the engine still leaves out comes first in its row, which is now part of
 * the outfit. One no longer among them (sent to the laundry, say) is not
 * brought back.
 */
export function withChosenOthers(suggestion: Suggestion, chosen: readonly string[]): Suggestion {
  if (chosen.length === 0) return suggestion;
  const rows = { ...suggestion.rows };
  const others = { ...suggestion.others };
  const proposedRows = { ...suggestion.proposedRows };
  for (const id of chosen) {
    const row = otherRowOf({ ...suggestion, others }, id);
    if (row === undefined) continue;
    rows[row] = [id, ...rows[row]];
    others[row] = others[row].filter((other) => other.id !== id);
    proposedRows[row] = true;
  }
  return { ...suggestion, rows, others, proposedRows };
}

/** A suggestion without its other pieces: no tile in any row (the evening sort). */
export function withoutOthers(suggestion: Suggestion): Suggestion {
  return { ...suggestion, others: mapRows(() => []) };
}
