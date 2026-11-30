import { useMemo, useState } from 'react';

import { db } from '../../db/client';
import { dayProgram } from '../../db/repositories/program';
import { getSettings } from '../../db/repositories/settings';
import type { Settings } from '../../db/schema';
import { getActiveWardrobe } from '../../db/repositories/wardrobes';
import { planWeather, resolveDayContext } from '../../domain/engine';
import { localDate, type LocalDate } from '../../domain/time';
import type { DayContext } from '../../domain/types';
import { headerTemperatures } from '../../domain/weather';
import { useSettingsRevision } from '../shared/settingsRevision';
import { useForecast } from '../weather/useForecast';

/** A day's activity, commutes and occasion, from the program. */
export function dayContext(date: LocalDate, settings: Settings): DayContext {
  const program = dayProgram(db, date);
  return (
    resolveDayContext(program.weekdayActivity, program.override, settings.commuteModes) ?? {
      // No weekly program before onboarding (S9): an office day until then.
      activity: 'office',
      commuteModes: settings.commuteModes,
      occasion: 'everyday',
    }
  );
}

/**
 * Today's date, program and weather, read when Today opens and after a
 * settings change: shared by
 * the Today screen and the tab bar (its tint in the dark theme). The
 * forecast is cached by TanStack Query, so both read the same fetch.
 */
export function useDayWeather() {
  // Fixed for the session: a new day at midnight is handled with the
  // evening sort (S7).
  const [now] = useState(() => new Date());
  // Read again after a change in the settings (city, week, times).
  const revision = useSettingsRevision();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- revision is the trigger
  const settings = useMemo(() => getSettings(db), [revision]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- revision is the trigger
  const wardrobe = useMemo(() => getActiveWardrobe(db), [revision]);
  const date = localDate(now, wardrobe.timeZone);

  // `settings` changes with every revision: the program is read again too.
  const context = useMemo(() => dayContext(date, settings), [date, settings]);

  const coordinates =
    wardrobe.latitude !== null && wardrobe.longitude !== null
      ? { latitude: wardrobe.latitude, longitude: wardrobe.longitude }
      : null;
  const forecast = useForecast(coordinates, date).data ?? null;

  const weather = useMemo(
    () => planWeather({ date, timeZone: wardrobe.timeZone, context, settings, forecast }),
    [date, wardrobe.timeZone, context, settings, forecast],
  );
  const temperatures = useMemo(
    () => (forecast ? headerTemperatures(forecast, now, wardrobe.timeZone) : null),
    [forecast, now, wardrobe.timeZone],
  );

  return { now, date, settings, wardrobe, context, forecast, weather, temperatures };
}
