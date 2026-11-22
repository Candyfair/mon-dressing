import { localTime } from '../time';
import type { FeltCategory } from '../types';
import { evaluateDay, hoursIn, isRainy } from './evaluate';
import { isClear, isSnow } from './reminders';
import type { DayWindow, Forecast, HourlyPoint } from './types';

// Tomorrow at the end of the evening sort (design spec 04, « Météo de demain »
// and « Personnage météo »). Structured data only: copy lives in i18n.

/** Morning before 12 h, afternoon from 12 h to 18 h, evening after. */
export type DayPeriod = 'morning' | 'afternoon' | 'evening';

export type TomorrowSky =
  | { kind: 'snow' } // « neige »
  | { kind: 'rain'; periods: readonly DayPeriod[] } // « pluie l’après-midi »
  | { kind: 'sunnyAllDay' } // « ensoleillé »
  | { kind: 'cloudy' } // « nuageux »
  | { kind: 'clearSky' }; // « ciel dégagé »

/** The frog's six outfits, named as in `assets/mascot/`. */
export type Mascot = 'snow' | 'rain' | 'heatwave' | 'sunny' | 'cloudy' | 'cold';

export interface TomorrowOutlook {
  // Lowest and highest air temperature of the active day, rounded.
  min: number;
  max: number;
  sky: TomorrowSky;
  mascot: Mascot;
}

export interface TomorrowInput {
  forecast: Forecast;
  // Tomorrow's constraining windows; empty on an indoor day.
  windows: readonly DayWindow[];
  activeDay: DayWindow;
  timeZone: string;
}

const PERIODS: readonly DayPeriod[] = ['morning', 'afternoon', 'evening'];

// The engine's categories, from the warmest (Candice, 21/11/2026).
const CATEGORY_MASCOT: Record<FeltCategory, Mascot> = {
  hot: 'heatwave',
  mild: 'sunny',
  cool: 'cloudy',
  cold: 'cold',
};

function periodOf(point: HourlyPoint, timeZone: string): DayPeriod {
  const time = localTime(point.time, timeZone);
  if (time < '12:00') return 'morning';
  if (time < '18:00') return 'afternoon';
  return 'evening';
}

function skyOf(hours: readonly HourlyPoint[], timeZone: string): TomorrowSky {
  if (hours.some((point) => isSnow(point.weatherCode))) return { kind: 'snow' };
  const rainy = hours.filter((point) => isRainy(point.precipitationProbability));
  if (rainy.length > 0) {
    const touched = new Set(rainy.map((point) => periodOf(point, timeZone)));
    return { kind: 'rain', periods: PERIODS.filter((period) => touched.has(period)) };
  }
  if (hours.every((point) => isClear(point.weatherCode))) return { kind: 'sunnyAllDay' };
  const cloudy = hours.filter((point) => !isClear(point.weatherCode)).length;
  return cloudy * 2 >= hours.length ? { kind: 'cloudy' } : { kind: 'clearSky' };
}

/**
 * Tomorrow's line and the frog's outfit: snow, then rain, over the active day;
 * otherwise the engine's category of the day. Null when the forecast does not
 * cover tomorrow.
 */
export function tomorrowOutlook({
  forecast,
  windows,
  activeDay,
  timeZone,
}: TomorrowInput): TomorrowOutlook | null {
  const hours = hoursIn(forecast, activeDay.temperature);
  const weather = evaluateDay(forecast, windows, activeDay);
  if (hours.length === 0 || weather === null) return null;
  const sky = skyOf(hours, timeZone);
  const temperatures = hours.map((point) => point.temperature);
  return {
    min: Math.round(Math.min(...temperatures)),
    max: Math.round(Math.max(...temperatures)),
    sky,
    mascot:
      sky.kind === 'snow' || sky.kind === 'rain' ? sky.kind : CATEGORY_MASCOT[weather.category],
  };
}
