import type { TFunction } from 'i18next';

import type { LocalTime } from '../../domain/time';
import { parseClockTime } from './clockTime';

/** « 7 h 00 », « 18 h 30 »: the settings always show the minutes (AN1). */
export function formatClockTime(time: LocalTime, t: TFunction): string {
  const { hour, minute } = parseClockTime(time);
  return t('settings.clock', { hour, minute: String(minute).padStart(2, '0') });
}
