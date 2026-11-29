import { defaultOutfit } from './defaultOutfit';
import { isAvailable, isWithinWearLimit } from './eligibility';
import { suggestedLayers } from './layers';
import { compareRanked, type RankedGarment, rotationScore, wasWornYesterday } from './rotation';
import {
  type EngineGarment,
  type OtherPiece,
  type OutfitSelection,
  ROW_SLOTS,
  rowOf,
  type RowSlot,
  type SuggestInput,
  type Suggestion,
} from './types';
import { type FilterGroup, matchUsages, weatherDistance } from './usageFilter';

// The order of the other pieces' reasons (Candice, 28/11/2026).
const FILTER_ORDER: readonly FilterGroup[] = ['weather', 'activity', 'occasion'];

/**
 * The suggestion engine (SPEC §7). Pure and deterministic: everything comes
 * from the input, nothing from the clock or the database. It filters and
 * orders; it never hides an eligible garment.
 */
export function suggest(input: SuggestInput): Suggestion {
  const { date, timeZone, garments, context, weather, indoorDay, settings, yesterday } = input;
  const yesterdayIds = new Set(Object.values(yesterday ?? {}));
  const conditions = weather?.conditions ?? null;

  const ranked: Record<RowSlot, RankedGarment[]> = {
    top: [],
    bottom: [],
    midLayer: [],
    outerLayer: [],
    shoes: [],
  };
  // Left out by their usages, for the « Voir les N autres » tile.
  const left: Record<RowSlot, (RankedGarment & { reason: FilterGroup; distance: number })[]> = {
    top: [],
    bottom: [],
    midLayer: [],
    outerLayer: [],
    shoes: [],
  };
  for (const garment of garments) {
    // Step 1: eligible garments. The caller passes the active wardrobe only.
    if (!isAvailable(garment, settings) || !isWithinWearLimit(garment)) continue;
    // Step 2: usage filter.
    const match = matchUsages(garment.usages, context, conditions);
    const entry: RankedGarment = {
      garment,
      airingShoes: garment.slot === 'shoes' && garment.location === 'airing',
      contextMatches: match.contextMatches,
      weatherMatch: match.weatherMatch,
      wornYesterday: wasWornYesterday(garment, date, timeZone, yesterdayIds),
      score: rotationScore(garment, date, timeZone, settings.rotationPace),
    };
    if (match.refusedBy === null) {
      ranked[rowOf(garment)].push(entry);
    } else {
      left[rowOf(garment)].push({
        ...entry,
        reason: match.refusedBy,
        // Only the weather ones are ordered by it: refused by the weather
        // means a weather is known (`&& weather` only narrows the type).
        distance:
          match.refusedBy === 'weather' && weather
            ? weatherDistance(garment.usages, weather.category)
            : 0,
      });
    }
  }

  // Step 4: rotation order.
  const rows = {} as Record<RowSlot, readonly string[]>;
  const others = {} as Record<RowSlot, readonly OtherPiece[]>;
  for (const slot of ROW_SLOTS) {
    rows[slot] = ranked[slot].sort(compareRanked).map((entry) => entry.garment.id);
    others[slot] = left[slot]
      .sort(
        (a, b) =>
          FILTER_ORDER.indexOf(a.reason) - FILTER_ORDER.indexOf(b.reason) ||
          a.distance - b.distance ||
          compareRanked(a, b),
      )
      .map((entry) => ({ id: entry.garment.id, reason: entry.reason }));
  }

  // Steps 3 and 5: layers and shoes, then the default outfit.
  const layers = suggestedLayers(weather, indoorDay);
  const proposedRows: Record<RowSlot, boolean> = {
    top: true,
    bottom: true,
    ...layers,
    // SPEC §6.3: no shoes in the default outfit of an indoor day.
    shoes: !indoorDay,
  };
  const { outfit, coordinationBroken } = defaultOutfit({
    rows,
    garmentsById: new Map(garments.map((garment) => [garment.id, garment])),
    proposedRows,
    yesterday,
  });
  return { rows, others, proposedRows, outfit, coordinationBroken };
}

/** How many statement pieces an outfit holds. */
export function statementCount(
  outfit: OutfitSelection,
  garmentsById: ReadonlyMap<string, Pick<EngineGarment, 'statementPiece'>>,
): number {
  const ids = Object.values(outfit);
  return ids.filter((id) => garmentsById.get(id)?.statementPiece === true).length;
}

/** More than one statement piece in an outfit: the discreet indicator (SPEC §4.5). */
export function statementConflict(
  outfit: OutfitSelection,
  garmentsById: ReadonlyMap<string, Pick<EngineGarment, 'statementPiece'>>,
): boolean {
  return statementCount(outfit, garmentsById) > 1;
}

/**
 * The position a row starts at next to pieces kept (SPEC §4.5): when a kept
 * piece is a statement piece, its first plain garment rather than a second
 * statement one; else, or with no plain garment, `preferred` (Candice,
 * 28/11/2026: a piece sent away by the day fan).
 */
export function coordinatedStart(
  ids: readonly string[],
  preferred: number,
  keptIds: readonly string[],
  garmentsById: ReadonlyMap<string, Pick<EngineGarment, 'statementPiece'>>,
): number {
  const isStatement = (id: string | undefined) =>
    id !== undefined && garmentsById.get(id)?.statementPiece === true;
  if (!keptIds.some(isStatement) || !isStatement(ids[preferred])) return preferred;
  const plain = ids.findIndex((id) => !isStatement(id));
  return plain === -1 ? preferred : plain;
}
