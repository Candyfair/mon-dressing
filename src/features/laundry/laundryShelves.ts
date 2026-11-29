// The Laundry's four shelves (SPEC §9.4, design spec 06). Pure: the garments
// and `now` are injected.
import type { LifecycleOperation } from '../../db/repositories/garmentLifecycle';
import type { LaundryGarment } from '../../db/repositories/laundry';
import type { LifecycleCommand } from '../../domain/lifecycle';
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
    if (isIronable(garment)) pieces.ironing.push(garment);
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

/**
 * To iron and ready for the iron: a wet piece (dirty or drying) waits for
 * the drying rack before joining « À repasser » (Candice, 29/11/2026).
 */
function isIronable(garment: LaundryGarment): boolean {
  if (!garment.toIron) return false;
  switch (garment.location) {
    case 'dirty':
    case 'drying':
      return false;
    case 'onDryingRack':
    case 'stored':
    case 'airing':
      return true;
    default: {
      const unreachable: never = garment.location;
      return unreachable;
    }
  }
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

/** Per shelf, the pieces that leave it with confetti. */
export type Leaving = Record<ShelfName, readonly string[]>;

const NOBODY: Leaving = { dirty: [], drying: [], onDryingRack: [], ironing: [] };

/**
 * The pieces a shelf's action puts away, which leave with confetti (Candice,
 * 29/11/2026): « Linge rangé » empties its selection from the drying rack;
 * « Repassé » from « À repasser », and from the drying rack for the pieces
 * there. Null: the action puts nothing away.
 */
export function putAwayBy(
  shelf: ShelfName,
  ids: readonly string[],
  pieces: Shelves['pieces'],
): Leaving | null {
  switch (shelf) {
    case 'onDryingRack':
      return { ...NOBODY, onDryingRack: ids };
    case 'ironing': {
      const onRack = new Set(pieces.onDryingRack.map((piece) => piece.id));
      return { ...NOBODY, ironing: ids, onDryingRack: ids.filter((id) => onRack.has(id)) };
    }
    case 'dirty':
    case 'drying':
      return null;
    default: {
      const unreachable: never = shelf;
      return unreachable;
    }
  }
}

// The way to the wardrobe from each shelf, through the cycle's own steps.
const TO_THE_WARDROBE: Record<Exclude<ShelfName, 'ironing'>, readonly LifecycleCommand[]> = {
  dirty: [{ type: 'washDone' }, { type: 'markDry', source: 'laundry' }, { type: 'putAway' }],
  drying: [{ type: 'markDry', source: 'laundry' }, { type: 'putAway' }],
  onDryingRack: [{ type: 'putAway' }],
};

/**
 * « Tout est lavé et rangé » (Candice, 29/11/2026): every piece dirty,
 * drying or on the drying rack goes to the wardrobe through the cycle's
 * steps, so a piece to iron is still to iron, in the clean basket.
 */
export function everythingAway(pieces: Shelves['pieces']): {
  operations: LifecycleOperation[];
  leaving: Leaving;
} {
  const shelves = ['dirty', 'drying', 'onDryingRack'] as const;
  return {
    operations: shelves.flatMap((shelf) =>
      pieces[shelf].flatMap((piece) =>
        TO_THE_WARDROBE[shelf].map((command) => ({ garmentId: piece.id, command })),
      ),
    ),
    leaving: {
      ...NOBODY,
      dirty: pieces.dirty.map((piece) => piece.id),
      drying: pieces.drying.map((piece) => piece.id),
      onDryingRack: pieces.onDryingRack.map((piece) => piece.id),
    },
  };
}

/** Whether « Tout est lavé et rangé » has anything to put away. */
export function hasWashing(pieces: Shelves['pieces']): boolean {
  return pieces.dirty.length + pieces.drying.length + pieces.onDryingRack.length > 0;
}

export type DayPart = 'morning' | 'afternoon' | 'evening';

export interface DryTime {
  // Today, tomorrow, or a later weekday (ISO, 1 = Monday).
  day: 'today' | 'tomorrow' | number;
  part: DayPart;
}

/**
 * « Sec demain matin »: when the first piece dries, as a part of the day in
 * the wardrobe's time zone. No hour: drying also depends on the humidity
 * (Candice, 29/11/2026). Before noon is the morning, before 18:00 the
 * afternoon, then the evening.
 */
export function dryTime(dryAt: Date, now: Date, timeZone: string): DryTime {
  const date = localDate(dryAt, timeZone);
  const hour = Number(localTime(dryAt, timeZone).slice(0, 2));
  const days = daysBetween(localDate(now, timeZone), date);
  return {
    day: days <= 0 ? 'today' : days === 1 ? 'tomorrow' : isoWeekday(date),
    part: hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening',
  };
}
