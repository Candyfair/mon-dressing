import { useEffect, useState } from 'react';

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
import type { Activity, CommuteMode } from '../../domain/types';
import type { City } from '../weather/geocoding';
import { keepIfSame } from '../shared/sameData';
import { markSettingsChanged, onSettingsWrite } from '../shared/settingsRevision';

function load() {
  return {
    settings: getSettings(db),
    program: getWeeklyProgram(db),
    wardrobe: getActiveWardrobe(db),
  };
}

/**
 * The settings, the weekly program and the city, read from the database;
 * every change is saved at once and every open Settings screen follows.
 */
export function useSettingsData() {
  const [data, setData] = useState(load);
  // A write in another Settings screen (a sub-screen): read again, without
  // a new render when nothing changed. Not Expo Router's useFocusEffect: it
  // rendered the whole screen twice more after mounting (A06 measure, 30/11).
  useEffect(() => onSettingsWrite(() => setData((current) => keepIfSame(current, load()))), []);

  // Every mounted Settings screen reads again, this one included.
  const saved = () => markSettingsChanged();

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
    toggleCommute: (mode: CommuteMode) => {
      // From SQLite, not the last render: two quick taps both count.
      const modes = getSettings(db).commuteModes;
      updateSettings(db, {
        commuteModes: modes.includes(mode)
          ? modes.filter((chosen) => chosen !== mode)
          : [...modes, mode],
      });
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
