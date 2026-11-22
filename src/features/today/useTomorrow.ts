import { useMemo } from 'react';

import { planTomorrow } from '../../domain/engine';
import { addDays } from '../../domain/time';
import type { TomorrowOutlook } from '../../domain/weather';
import { dayContext } from './useDayWeather';
import type { useToday } from './useToday';

/**
 * Tomorrow's line and the frog's outfit at the end of the evening sort
 * (design spec 04), from the forecast Today already holds. Null without it.
 */
export function useTomorrow(today: ReturnType<typeof useToday>, enabled: boolean) {
  const { date, wardrobe, settings, forecast } = today;
  return useMemo((): TomorrowOutlook | null => {
    if (!enabled) return null;
    const tomorrow = addDays(date, 1);
    return planTomorrow({
      date: tomorrow,
      timeZone: wardrobe.timeZone,
      context: dayContext(tomorrow, settings),
      settings,
      forecast,
    });
  }, [enabled, date, wardrobe.timeZone, settings, forecast]);
}
