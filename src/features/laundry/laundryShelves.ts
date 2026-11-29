// The Laundry's four shelves (SPEC §9.4, design spec 06). Pure: the garments
// and `now` are injected.
import type { LaundryGarment } from '../../db/repositories/laundry';
import { daysBetween, isoWeekday, localDate, localTime } from '../../domain/time';

export const SHELVES = ['dirty', 'drying', 'onDryingRack', 'ironing'] as const;
export type ShelfName = (typeof SHELVES)[number];

export interface Shelves {
  pieces: Record<ShelfName, LaundryGarment[]>;
  // Distinct pieces: one to iron on the drying rack is on two shelves.
  total: number;
  // When the first drying piece moves to the drying rack; null when none dries.
  dryAt: Date | null;
}

const HOUR_MS = 60 * 60 * 1000;

export function laundryShelves(
  garments: readonly LaundryGarment[],
  dryingDelayHours: number,
): Shelves {
  const pieces: Record<ShelfName, LaundryGarment[]> = {
    dirty: [],
    drying: [],
    onDryingRack: [],
    ironing: [],
  };
  let total = 0;
  for (const garment of garments) {
    const shelf = shelfOf(garment);
    if (shelf !== null) pieces[shelf].push(garment);
    if (garment.toIron) pieces.ironing.push(garment);
    if (shelf !== null || garment.toIron) total += 1;
  }
  const firstDrying = pieces.drying[0];
  return {
    pieces,
    total,
    dryAt:
      firstDrying === undefined
        ? null
        : new Date(firstDrying.locationSince.getTime() + dryingDelayHours * HOUR_MS),
  };
}

function shelfOf(garment: LaundryGarment): ShelfName | null {
  switch (garment.location) {
    case 'dirty':
    case 'drying':
    case 'onDryingRack':
      return garment.location;
    case 'stored':
    case 'airing':
      return null;
    default: {
      const unreachable: never = garment.location;
      return unreachable;
    }
  }
}

/**
 * The pieces « Tout » selects: on the drying rack, only the ones ready to
 * wear (LaundryShelf README); elsewhere, the whole shelf.
 */
export function selectableByAll(shelf: ShelfName, pieces: readonly LaundryGarment[]): string[] {
  return pieces
    .filter((piece) => shelf !== 'onDryingRack' || !piece.toIron)
    .map((piece) => piece.id);
}

/** Whether every piece « Tout » selects is selected (and there is one). */
export function isAllSelected(
  shelf: ShelfName,
  pieces: readonly LaundryGarment[],
  selected: ReadonlySet<string>,
): boolean {
  const all = selectableByAll(shelf, pieces);
  return all.length > 0 && all.every((id) => selected.has(id));
}

export interface DryTime {
  // Today, tomorrow, or a later weekday (ISO, 1 = Monday).
  day: 'today' | 'tomorrow' | number;
  hour: number;
}

/**
 * « Sec demain vers 9 h » (design spec 06): the time the first piece dries,
 * to the nearest hour, in the wardrobe's time zone.
 */
export function dryTime(dryAt: Date, now: Date, timeZone: string): DryTime {
  const rounded = new Date(Math.round(dryAt.getTime() / HOUR_MS) * HOUR_MS);
  const date = localDate(rounded, timeZone);
  const hour = Number(localTime(rounded, timeZone).slice(0, 2));
  const days = daysBetween(localDate(now, timeZone), date);
  return { day: days <= 0 ? 'today' : days === 1 ? 'tomorrow' : isoWeekday(date), hour };
}
