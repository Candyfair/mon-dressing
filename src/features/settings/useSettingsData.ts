import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { db } from '../../db/client';
import { getWeeklyProgram, setWeekdayActivity } from '../../db/repositories/program';
import {
  type EditableSettings,
  getSettings,
  type TimeSetting,
  updateSettings,
} from '../../db/repositories/settings';
import { getActiveWardrobe, setWardrobeLocation } from '../../db/repositories/wardrobes';
import type { IsoWeekday, LocalTime } from '../../domain/time';
import type { Activity } from '../../domain/types';
import type { City } from '../weather/geocoding';
import { keepIfSame } from '../shared/sameData';
import { markSettingsChanged } from '../shared/settingsRevision';

function load() {
  return {
    settings: getSettings(db),
    program: getWeeklyProgram(db),
    wardrobe: getActiveWardrobe(db),
  };
}

/**
 * The settings, the weekly program and the city, read from the database
 * when the screen comes back on top; every change is saved at once.
 */
export function useSettingsData() {
  const [data, setData] = useState(load);
  // Back from a sub-screen: read again, without a new render when nothing
  // changed (the first focus, right after mounting).
  useFocusEffect(useCallback(() => setData((current) => keepIfSame(current, load())), []));

  const saved = () => {
    markSettingsChanged();
    setData(load());
  };

  return {
    ...data,
    update: (patch: Partial<EditableSettings>) => {
      updateSettings(db, patch);
      saved();
    },
    setTime: (setting: TimeSetting, time: LocalTime) => {
      // Assigned by key: TypeScript checks `time` against every time column.
      const patch: Partial<EditableSettings> = {};
      patch[setting] = time;
      updateSettings(db, patch);
      saved();
    },
    setWeekday: (weekday: IsoWeekday, activity: Activity) => {
      setWeekdayActivity(db, weekday, activity);
      saved();
    },
    setCity: (city: City) => {
      setWardrobeLocation(db, data.wardrobe.id, {
        cityName: city.name,
        latitude: city.latitude,
        longitude: city.longitude,
      });
      saved();
    },
  };
}
