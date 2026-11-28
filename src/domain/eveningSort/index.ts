// The evening sort (SPEC §8.5, design spec 04). Pure: the clock, the day's
// outfit and the settings are passed in. The choices stay on screen and are
// written only at « Terminer le tri », by the outfits repository.
import {
  canBeAt,
  isWearable,
  type LifecycleState,
  recommendSort,
  type SortDestination,
} from '../lifecycle';
import { type LocalDate, type LocalTime, zonedInstant } from '../time';
import type { Slot } from '../types';

/** What Today shows of the day's outfit, for the sort. */
export type SortPhase =
  // Before the sort time: the day's Today.
  | 'day'
  // After it, with a validated or probable outfit of at least one piece.
  | 'sort'
  // « Terminer le tri » was tapped.
  | 'sorted'
  // After it, with nothing to sort: Today stays as during the day.
  | 'none';

export interface DayOutfitForSort {
  // `none`: nothing validated and the app not closed with an outfit today.
  status: 'validated' | 'probable' | 'none';
  pieceCount: number;
  sortedAt: Date | null;
}

/** The instant the day's sort starts, in the wardrobe's time zone. */
export function sortStart(date: LocalDate, eveningSortTime: LocalTime, timeZone: string): Date {
  return zonedInstant(date, eveningSortTime, timeZone);
}

export function sortPhase({
  now,
  date,
  timeZone,
  eveningSortTime,
  outfit,
}: {
  now: Date;
  date: LocalDate;
  timeZone: string;
  eveningSortTime: LocalTime;
  outfit: DayOutfitForSort;
}): SortPhase {
  if (now < sortStart(date, eveningSortTime, timeZone)) return 'day';
  if (outfit.sortedAt !== null) return 'sorted';
  if (outfit.status === 'none' || outfit.pieceCount === 0) return 'none';
  return 'sort';
}

/** A piece of the outfit being sorted. */
export interface SortPiece extends Pick<LifecycleState, 'wearCount' | 'location'> {
  id: string;
  slot: Slot;
  // Wear limit of its type; null for shoes.
  maxWears: number | null;
}

/** Each piece's destination, once chosen. A piece without one was not worn. */
export type SortChoices = Readonly<Record<string, SortDestination>>;

/**
 * A worn piece sent to the laundry during the day (from the Wardrobe, say):
 * no longer wearable. The sort says so, and leaves the choice free (Candice,
 * 28/11/2026).
 */
export function isAlreadyDirty(piece: Pick<SortPiece, 'location'>): boolean {
  return !isWearable(piece.location);
}

/**
 * At the start of the sort, shoes are already put away (design spec 04), and
 * a piece already in the laundry is « au sale ».
 */
export function initialSortChoices(
  pieces: readonly Pick<SortPiece, 'id' | 'slot' | 'location'>[],
): SortChoices {
  return Object.fromEntries(
    pieces.flatMap((piece): [string, SortDestination][] => {
      if (isAlreadyDirty(piece)) return [[piece.id, 'dirty']];
      return piece.slot === 'shoes' ? [[piece.id, 'stored']] : [];
    }),
  );
}

/** Releasing on the active destination removes it (SPEC §8.5). */
export function chooseSort(
  choices: SortChoices,
  pieceId: string,
  destination: SortDestination,
): SortChoices {
  const { [pieceId]: current, ...others } = choices;
  return current === destination ? others : { ...others, [pieceId]: destination };
}

/** « Ranger le reste »: every piece without a choice is put away. */
export function putAwayTheRest(choices: SortChoices, pieceIds: readonly string[]): SortChoices {
  return Object.fromEntries(
    pieceIds.map((id): [string, SortDestination] => [id, choices[id] ?? 'stored']),
  );
}

/** The pieces still without a choice: they will count as not worn. */
export function unsortedPieces(choices: SortChoices, pieceIds: readonly string[]): string[] {
  return pieceIds.filter((id) => choices[id] === undefined);
}

/**
 * The highlighted option (SPEC §8.5): airing until the wear limit, dirty
 * after, shoes put away. A probable outfit is not worn yet: today's wear is
 * counted here, as it will be at « Terminer le tri ».
 */
export function recommendedSort(
  piece: SortPiece,
  { wornToday, airingEnabled }: { wornToday: boolean; airingEnabled: boolean },
): SortDestination {
  if (isAlreadyDirty(piece)) return 'dirty';
  // One more wear reaches the limit one wear earlier.
  const limit = (piece.maxWears ?? Number.POSITIVE_INFINITY) - (wornToday ? 0 : 1);
  return recommendSort(piece, limit, airingEnabled);
}

/** What a piece's fan offers, and the option it highlights. */
export interface SortMenu {
  destinations: readonly SortDestination[];
  highlight: {
    destination: SortDestination;
    // The choice made, else the advice.
    kind: 'selected' | 'recommended';
    // « Déjà au sale »: sent to the laundry during the day, said, not imposed.
    alreadyDirty: boolean;
  } | null;
}

const SORT_DESTINATIONS: readonly SortDestination[] = ['airing', 'dirty', 'stored'];

/**
 * The fan of a piece (SPEC §8.5): Aérer, Au sale, Ranger; Aérer only while
 * airing is on; shoes air or are put away, never washed (Candice,
 * 28/11/2026). The choice made is highlighted, else the advice.
 */
export function sortMenu(
  piece: Pick<SortPiece, 'slot' | 'location'>,
  choice: SortDestination | undefined,
  { airingEnabled, recommended }: { airingEnabled: boolean; recommended: SortDestination },
): SortMenu {
  const destinations = SORT_DESTINATIONS.filter(
    (destination) =>
      (destination !== 'airing' || airingEnabled) && canBeAt(piece.slot, destination),
  );
  const highlighted = choice ?? recommended;
  if (!destinations.includes(highlighted)) {
    return { destinations, highlight: null };
  }
  return {
    destinations,
    highlight: {
      destination: highlighted,
      kind: choice === undefined ? 'recommended' : 'selected',
      alreadyDirty: highlighted === 'dirty' && isAlreadyDirty(piece),
    },
  };
}

/**
 * « Aérer plutôt que laver ? » is asked at the start of a sort, until it is
 * answered, when a piece could be aired (design spec 04): one advised to air
 * while airing is still offered. Shoes are never advised to air.
 */
export function asksAiring(
  airingEnabled: boolean | null,
  advised: readonly (SortDestination | null)[],
): boolean {
  return airingEnabled === null && advised.includes('airing');
}

/**
 * « N lavages évités »: the pieces aired instead of washed. Shoes air between
 * two wears but are never washed (Candice, 28/11/2026).
 */
export function washesAvoided(
  choices: SortChoices,
  pieces: ReadonlyMap<string, Pick<SortPiece, 'slot'>>,
): number {
  return Object.entries(choices).filter(
    ([id, destination]) => destination === 'airing' && pieces.get(id)?.slot !== 'shoes',
  ).length;
}

/** « 1 au sale · 1 à aérer · 3 rangées », counted per destination. */
export function sortSummary(choices: SortChoices): Record<SortDestination, number> {
  const summary: Record<SortDestination, number> = { dirty: 0, airing: 0, stored: 0 };
  for (const destination of Object.values(choices)) summary[destination] += 1;
  return summary;
}
