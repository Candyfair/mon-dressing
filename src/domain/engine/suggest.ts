import { defaultOutfit } from './defaultOutfit';
import { isAvailable, isWithinWearLimit } from './eligibility';
import { suggestedLayers } from './layers';
import { compareRanked, type RankedGarment, rotationScore, wasWornYesterday } from './rotation';
import {
  type EngineGarment,
  type OutfitSelection,
  ROW_SLOTS,
  rowOf,
  type RowSlot,
  type SuggestInput,
  type Suggestion,
} from './types';
import { matchUsages, weatherDistance } from './usageFilter';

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
  // Left out by the weather alone, for "Voir les autres ?".
  const nearby: Record<RowSlot, (RankedGarment & { distance: number })[]> = {
    top: [],
    bottom: [],
    midLayer: [],
    outerLayer: [],
    shoes: [],
  };
  for (const garment of garments) {
    // Step 1: eligible garments. The caller passes the active wardrobe only.
    if (!isAvailable(garment, date, timeZone, settings) || !isWithinWearLimit(garment)) continue;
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
    if (match.passes) {
      ranked[rowOf(garment)].push(entry);
    } else if (weather && matchUsages(garment.usages, context, null).passes) {
      nearby[rowOf(garment)].push({
        ...entry,
        distance: weatherDistance(garment.usages, weather.category),
      });
    }
  }

  // Step 4: rotation order.
  const rows = {} as Record<RowSlot, readonly string[]>;
  const closest = {} as Record<RowSlot, readonly string[]>;
  for (const slot of ROW_SLOTS) {
    rows[slot] = ranked[slot].sort(compareRanked).map((entry) => entry.garment.id);
    closest[slot] = nearby[slot]
      .sort((a, b) => (a.distance === b.distance ? compareRanked(a, b) : a.distance - b.distance))
      .map((entry) => entry.garment.id);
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
  return { rows, closest, proposedRows, outfit, coordinationBroken };
}

/** More than one statement piece in an outfit: the discreet indicator (SPEC §4.5). */
export function statementConflict(
  outfit: OutfitSelection,
  garmentsById: ReadonlyMap<string, Pick<EngineGarment, 'statementPiece'>>,
): boolean {
  const ids = Object.values(outfit);
  return ids.filter((id) => garmentsById.get(id)?.statementPiece === true).length > 1;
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
