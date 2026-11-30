// What the Wardrobe shows (SPEC §9.5, design spec 05): pieces by category,
// narrowed by the filters, and where they are when a filter leaves none.
// Pure: the pieces and the drying rack setting are given.
import type { WardrobeGarment } from '../../db/repositories/wardrobe';
import { isAvailable } from '../../domain/engine/eligibility';
import type { Slot } from '../../domain/types';
import type { StatusKind } from '../../ui/StatusIcon';

/** The category pills, in the order one dresses (Candice, 21/11). */
export const CATEGORIES = [
  'tops',
  'bottoms',
  'dresses',
  'midLayers',
  'outerLayers',
  'shoes',
] as const;
export type Category = (typeof CATEGORIES)[number];

/** The slot of each category: one pill per layer (Candice, 29/11). */
export function slotsOf(category: Category): readonly Slot[] {
  switch (category) {
    case 'tops':
      return ['top'];
    case 'bottoms':
      return ['bottom'];
    case 'dresses':
      return ['onePiece'];
    case 'midLayers':
      return ['midLayer'];
    case 'outerLayers':
      return ['outerLayer'];
    case 'shoes':
      return ['shoes'];
    default: {
      const never: never = category;
      return never;
    }
  }
}

/** « Vélo » shows only with its setting on (Candice, 30/11). */
export const FILTERS = ['available', 'favorites', 'sport', 'bike'] as const;
export type Filter = (typeof FILTERS)[number];
/** The filters the header offers: « Vélo » with its setting only. */
export function filtersFor({
  wardrobeBikeFilter,
}: {
  wardrobeBikeFilter: boolean;
}): readonly Filter[] {
  return wardrobeBikeFilter ? FILTERS : FILTERS.filter((filter) => filter !== 'bike');
}

/** The filters on; each is a toggle, and they add up. */
export type Filters = ReadonlySet<Filter>;
export const NO_FILTER: Filters = new Set();

export interface ViewSettings {
  dryingRackCountsAsStorage: boolean;
}

function passes(
  piece: WardrobeGarment,
  filter: Filter,
  { dryingRackCountsAsStorage }: ViewSettings,
): boolean {
  switch (filter) {
    case 'available':
      return isAvailable(piece, { dryingRackCountsAsStorage });
    case 'favorites':
      return piece.isFavorite;
    case 'sport':
      return piece.sport;
    case 'bike':
      return piece.bike;
    default: {
      const never: never = filter;
      return never;
    }
  }
}

/** The pieces of a category, in the order they were added. */
export function inCategory(
  pieces: readonly WardrobeGarment[],
  category: Category,
): WardrobeGarment[] {
  const slots = slotsOf(category);
  return pieces.filter((piece) => slots.includes(piece.slot));
}

/** The pieces every filter on lets through. */
export function filtered(
  pieces: readonly WardrobeGarment[],
  filters: Filters,
  settings: ViewSettings,
): WardrobeGarment[] {
  return pieces.filter((piece) => [...filters].every((filter) => passes(piece, filter, settings)));
}

/**
 * The statuses a piece shows, in the StatusIcon order: favourite and balcony,
 * then where it is in the laundry, then to iron. A piece to iron on the
 * drying rack has both (design-system StatusIcon).
 */
export function statusesOf(piece: WardrobeGarment): StatusKind[] {
  const statuses: StatusKind[] = [];
  if (piece.isFavorite) statuses.push('favorite');
  switch (piece.location) {
    case 'airing':
    case 'dirty':
    case 'drying':
    case 'onDryingRack':
      statuses.push(piece.location);
      break;
    case 'stored':
      break;
    default: {
      const never: never = piece.location;
      return never;
    }
  }
  if (piece.toIron) statuses.push('toIron');
  return statuses;
}

/** Why a piece is not available: where it is in the laundry, else to iron. */
export type Away = 'dirty' | 'drying' | 'onDryingRack' | 'toIron';
const AWAY_ORDER: readonly Away[] = ['dirty', 'drying', 'onDryingRack', 'toIron'];

export function awayOf(
  piece: Pick<WardrobeGarment, 'location' | 'toIron'>,
  settings: ViewSettings,
): Away | null {
  if (isAvailable(piece, settings)) return null;
  switch (piece.location) {
    case 'dirty':
    case 'drying':
      return piece.location;
    case 'onDryingRack':
      // On the rack with the setting off, or on the rack and to iron.
      return piece.toIron ? 'toIron' : 'onDryingRack';
    case 'stored':
    case 'airing':
      return 'toIron';
    default: {
      const never: never = piece.location;
      return never;
    }
  }
}

/**
 * What a category shows once filtered (design spec 05):
 * - `pieces`: the carousel or the grid;
 * - `empty`: no piece in the category at all (U1);
 * - `away`: « Disponibles » left none, and the other filters some: where they
 *   are, with their counts (U2);
 * - `none`: the other filters left none.
 */
export type WardrobeView =
  | { kind: 'pieces'; pieces: WardrobeGarment[] }
  | { kind: 'empty' }
  | { kind: 'away'; away: { status: Away; count: number }[] }
  | { kind: 'none' };

export function wardrobeView(
  pieces: readonly WardrobeGarment[],
  category: Category,
  filters: Filters,
  settings: ViewSettings,
): WardrobeView {
  const all = inCategory(pieces, category);
  if (all.length === 0) return { kind: 'empty' };
  const shown = filtered(all, filters, settings);
  if (shown.length > 0) return { kind: 'pieces', pieces: shown };
  if (!filters.has('available')) return { kind: 'none' };
  const others = filtered(
    all,
    new Set([...filters].filter((filter) => filter !== 'available')),
    settings,
  );
  if (others.length === 0) return { kind: 'none' };
  const counts = new Map<Away, number>();
  for (const piece of others) {
    const away = awayOf(piece, settings);
    if (away !== null) counts.set(away, (counts.get(away) ?? 0) + 1);
  }
  return {
    kind: 'away',
    away: AWAY_ORDER.filter((status) => counts.has(status)).map((status) => ({
      status,
      count: counts.get(status) ?? 0,
    })),
  };
}

/**
 * The place the carousel rests on: the piece it rested on, or, once that one
 * left (filtered out, deleted), the piece now at its place, the last one if
 * the list got shorter.
 */
export function restingIndex(
  shown: readonly Pick<WardrobeGarment, 'id'>[],
  resting: { id: string; index: number } | undefined,
): number {
  const found = resting ? shown.findIndex((piece) => piece.id === resting.id) : -1;
  return found >= 0 ? found : Math.max(0, Math.min(resting?.index ?? 0, shown.length - 1));
}
