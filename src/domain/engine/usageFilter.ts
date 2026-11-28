import { parseUsage } from '../catalogue/usageGroups';
import type {
  Activity,
  CommuteMode,
  DayContext,
  FeltCategory,
  Occasion,
  Usage,
  WeatherUsage,
} from '../types';

/** The usage groups that can leave a garment out, in the order they are told. */
export type FilterGroup = 'weather' | 'activity' | 'occasion';

export interface UsageMatch {
  passes: boolean;
  // The first group that leaves it out (weather, activity, occasion), for
  // Today's other pieces (SPEC §7 step 6); null when it passes.
  refusedBy: FilterGroup | null;
  // Activity, commute and occasion groups where the garment has a usage that
  // explicitly matches the day: such garments come first in their row.
  contextMatches: number;
  // A Weather usage matching today's conditions: next in line, after the
  // context ("Télétravail first, then the weather", Candice, 2026-11-15).
  weatherMatch: boolean;
}

interface GroupedUsages {
  weather: WeatherUsage[];
  activity: Activity[];
  commute: CommuteMode[];
  occasion: Occasion[];
}

function groupUsages(usages: readonly Usage[]): GroupedUsages {
  const grouped: GroupedUsages = { weather: [], activity: [], commute: [], occasion: [] };
  for (const usage of usages) {
    const parsed = parseUsage(usage);
    switch (parsed.group) {
      case 'weather':
        grouped.weather.push(parsed.value);
        break;
      case 'activity':
        grouped.activity.push(parsed.value);
        break;
      case 'commute':
        grouped.commute.push(parsed.value);
        break;
      case 'occasion':
        grouped.occasion.push(parsed.value);
        break;
      default: {
        const exhaustive: never = parsed;
        throw new Error(`Unknown usage group: ${String(exhaustive)}`);
      }
    }
  }
  return grouped;
}

// Felt categories from the warmest to the coldest.
const FELT_SCALE: readonly FeltCategory[] = ['hot', 'mild', 'cool', 'cold'];

/**
 * Steps between the day's felt category and the nearest one among the
 * garment's Weather usages. Infinity without any (a Rain-only garment).
 */
export function weatherDistance(usages: readonly Usage[], category: FeltCategory): number {
  const today = FELT_SCALE.indexOf(category);
  return Math.min(
    ...groupUsages(usages).weather.flatMap((value) =>
      value === 'rain' ? [] : [Math.abs(FELT_SCALE.indexOf(value) - today)],
    ),
  );
}

// One group's verdict: no usage in the group = every case of the group.
type GroupVerdict = 'allCases' | 'match' | 'noMatch';

function verdict(values: readonly string[], matches: () => boolean): GroupVerdict {
  if (values.length === 0) return 'allCases';
  return matches() ? 'match' : 'noMatch';
}

/**
 * SPEC §7 step 2, group by group: weather (one of today's conditions),
 * activity and occasion filter. Commute never filters: a garment sharing a
 * commute mode with the day only comes first (Candice, 2026-11-19).
 * `conditions` is null when the weather is unknown: the Weather group passes.
 */
export function matchUsages(
  usages: readonly Usage[],
  context: DayContext,
  conditions: readonly WeatherUsage[] | null,
): UsageMatch {
  const grouped = groupUsages(usages);
  const weather: GroupVerdict =
    conditions === null
      ? 'allCases'
      : verdict(grouped.weather, () => grouped.weather.some((value) => conditions.includes(value)));
  const activity = verdict(grouped.activity, () => grouped.activity.includes(context.activity));
  const occasion = verdict(grouped.occasion, () => grouped.occasion.includes(context.occasion));
  const filteringVerdicts: GroupVerdict[] = [activity, occasion];
  // One mode in common with the day is enough; no commute today, no match.
  const commuteMatch = grouped.commute.some((mode) => context.commuteModes.includes(mode));
  const refusedBy: FilterGroup | null =
    weather === 'noMatch'
      ? 'weather'
      : activity === 'noMatch'
        ? 'activity'
        : occasion === 'noMatch'
          ? 'occasion'
          : null;
  return {
    passes: refusedBy === null,
    refusedBy,
    contextMatches:
      filteringVerdicts.filter((value) => value === 'match').length + Number(commuteMatch),
    weatherMatch: weather === 'match',
  };
}
