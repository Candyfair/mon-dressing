// The statuses fan (SPEC §9.1): the Wardrobe long press, and Today's long
// press during the day (§9.3). Pure: it says what the fan offers and what a
// choice does; the repositories write it.
import {
  canBeAt,
  type LifecycleCommand,
  type LifecycleState,
  type StatusSource,
  type WardrobeStatus,
} from '../lifecycle';
import type { Slot } from '../types';

/** A status of the fan: a lifecycle status, or the favourite mark. */
export type StatusOption = 'favorite' | WardrobeStatus;

/** What the fan needs to know of a piece. */
export interface StatusPiece extends Pick<LifecycleState, 'location' | 'toIron'> {
  slot: Slot;
  isFavorite: boolean;
}

export interface StatusMenu {
  options: readonly StatusOption[];
  // The active status the fan highlights (« Sélectionné : … »); no advice.
  selected: StatusOption | null;
}

/** What choosing an option does. */
export type StatusAction =
  { type: 'lifecycle'; command: LifecycleCommand } | { type: 'favorite'; isFavorite: boolean };

// The Wardrobe's order (design spec 05).
const OPTIONS: readonly StatusOption[] = [
  'favorite',
  'airing',
  'dirty',
  'stored',
  'drying',
  'onDryingRack',
  'toIron',
];

function isOffered(piece: StatusPiece, option: StatusOption, airingEnabled: boolean | null) {
  switch (option) {
    case 'favorite':
      return true;
    case 'toIron':
      // Shoes are never ironed (SPEC §8.1).
      return piece.slot !== 'shoes';
    case 'stored':
      // « Ranger » only takes a piece back to the wardrobe.
      return piece.location !== 'stored';
    case 'airing':
      // Airing turned off: no airing option (SPEC §8.3).
      return airingEnabled !== false && canBeAt(piece.slot, option);
    case 'dirty':
    case 'drying':
    case 'onDryingRack':
      return canBeAt(piece.slot, option);
    default: {
      const never: never = option;
      return never;
    }
  }
}

/** Whether a piece already has that status: releasing on it removes it. */
export function isActive(piece: StatusPiece, option: StatusOption): boolean {
  switch (option) {
    case 'favorite':
      return piece.isFavorite;
    case 'toIron':
      return piece.toIron;
    case 'stored':
      // The wardrobe is where a piece is without a status.
      return false;
    case 'airing':
    case 'dirty':
    case 'drying':
    case 'onDryingRack':
      return piece.location === option;
    default: {
      const never: never = option;
      return never;
    }
  }
}

/**
 * The fan of a piece: the Wardrobe statuses its slot allows. No advice: the
 * fan highlights the active status, its place first, then « À repasser »,
 * then « Favori » (Candice, 28/11/2026).
 */
export function statusMenu(
  piece: StatusPiece,
  { airingEnabled }: { airingEnabled: boolean | null },
): StatusMenu {
  const options = OPTIONS.filter((option) => isOffered(piece, option, airingEnabled));
  const active: readonly (StatusOption | null)[] = [
    piece.location === 'stored' ? null : piece.location,
    piece.toIron ? 'toIron' : null,
    piece.isFavorite ? 'favorite' : null,
  ];
  const selected =
    active.find((option): option is StatusOption => option !== null && options.includes(option)) ??
    null;
  return { options, selected };
}

/**
 * What choosing `option` does to the piece: set it, or remove it when it is
 * active. Null for an option the fan did not offer: nothing is written.
 */
export function statusAction(
  piece: StatusPiece,
  menu: StatusMenu,
  option: StatusOption,
  source: StatusSource,
): StatusAction | null {
  if (!menu.options.includes(option)) return null;
  const active = isActive(piece, option);
  if (option === 'favorite') return { type: 'favorite', isFavorite: !active };
  return {
    type: 'lifecycle',
    command: { type: active ? 'clearStatus' : 'setStatus', status: option, source },
  };
}
