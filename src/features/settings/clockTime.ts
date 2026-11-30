import type { TFunction } from 'i18next';

import type { LocalTime } from '../../domain/time';

// The settings times move by 5 minutes (the wheels' minutes).
export const MINUTE_STEP = 5;
export const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
export const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, step) => step * MINUTE_STEP);

export interface ClockTime {
  hour: number;
  minute: number;
}

/** « 08:30 » → { hour: 8, minute: 30 }. */
export function parseClockTime(time: LocalTime): ClockTime {
  const [hour = '0', minute = '0'] = time.split(':');
  return { hour: Number(hour), minute: Number(minute) };
}

/** { hour: 8, minute: 30 } → « 08:30 », as the settings store it. */
export function toLocalTime({ hour, minute }: ClockTime): LocalTime {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * The wheel item of a minute, the nearest step for one set elsewhere. The
 * hour is not carried (07:58 shows 07:00): every stored time comes from the
 * wheels, on 5-minute steps.
 */
export function minuteIndex(minute: number): number {
  return Math.round(minute / MINUTE_STEP) % MINUTES.length;
}

/** « 7 h 00 », « 18 h 30 »: the settings always show the minutes (AN1). */
export function formatClockTime(time: LocalTime, t: TFunction): string {
  const { hour, minute } = parseClockTime(time);
  return t('settings.clock', { hour, minute: String(minute).padStart(2, '0') });
}
