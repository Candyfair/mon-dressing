import { localDate } from '../time';
import type { Forecast, HourlyPoint } from './types';

/** The two temperatures of Today's header: « 9° → 14° ». */
export interface HeaderTemperatures {
  // Air temperature of the current hour, rounded.
  current: number;
  // Highest air temperature of the local day, rounded.
  max: number;
}

/**
 * Current and maximum air temperature of `now`'s local day. Null when the
 * forecast has no point for that day (stale cache from another day).
 */
export function headerTemperatures(
  forecast: Forecast,
  now: Date,
  timeZone: string,
): HeaderTemperatures | null {
  const day = dayPoints(forecast, now, timeZone);
  const current = currentOf(day, now);
  if (!current) {
    return null;
  }
  return {
    current: Math.round(current.temperature),
    max: Math.round(Math.max(...day.map((point) => point.temperature))),
  };
}

/**
 * The forecast hour `now` falls in, on its local day. Null when the forecast
 * has no point for that day.
 */
export function currentHour(forecast: Forecast, now: Date, timeZone: string): HourlyPoint | null {
  return currentOf(dayPoints(forecast, now, timeZone), now);
}

function dayPoints(forecast: Forecast, now: Date, timeZone: string): HourlyPoint[] {
  const today = localDate(now, timeZone);
  return forecast.hourly.filter((point) => localDate(point.time, timeZone) === today);
}

// The last point at or before now; before the first point, the first one.
function currentOf(day: readonly HourlyPoint[], now: Date): HourlyPoint | null {
  return day.findLast((point) => point.time.getTime() <= now.getTime()) ?? day[0] ?? null;
}
