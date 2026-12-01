// The local notifications to schedule (SPEC §9.8, opt-in). Pure: the clock,
// the settings, the day's outfit and the drying pieces are passed in. The app
// cancels every scheduled notification and schedules this list again, at
// launch and after each change that moves one of them.
import { addDays, HOUR_MS, localDate, type LocalTime, zonedInstant } from '../time';

// Mornings scheduled ahead: the app may stay closed a few days. Far below
// the 64 notifications iOS keeps per app.
export const MORNING_DAYS_AHEAD = 7;
const MINUTE_MS = 60 * 1000;

export type PlannedNotification =
  // « Tenue du matin », every day at `outfitReadyTime`.
  | { kind: 'morning'; id: string; at: Date }
  // « Rappel du tri du soir », today at `eveningSortTime`, while the day's
  // validated outfit is not sorted.
  | { kind: 'eveningSort'; id: string; at: Date }
  // « Linge sec », when a batch of drying pieces is dry.
  | { kind: 'laundryDry'; id: string; at: Date; pieceCount: number };

export interface NotificationPlanInput {
  now: Date;
  timeZone: string;
  settings: {
    morningNotification: boolean;
    eveningSortNotification: boolean;
    laundryDryNotification: boolean;
    outfitReadyTime: LocalTime;
    eveningSortTime: LocalTime;
    dryingDelayHours: number;
  };
  // Today's outfit is validated and its sort not finished.
  todayAwaitsSort: boolean;
  // When each drying piece was put to dry (`locationSince`).
  dryingSince: readonly Date[];
}

/** Every notification still to come, soonest first. */
export function planNotifications(input: NotificationPlanInput): PlannedNotification[] {
  const planned = [...mornings(input), ...eveningSort(input), ...laundryDry(input)];
  return planned
    .filter((notification) => notification.at.getTime() > input.now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

function mornings({ now, timeZone, settings }: NotificationPlanInput): PlannedNotification[] {
  if (!settings.morningNotification) return [];
  const today = localDate(now, timeZone);
  // Today's morning when it is still to come, then the next days.
  return Array.from({ length: MORNING_DAYS_AHEAD + 1 }, (_, offset) => {
    const date = addDays(today, offset);
    return {
      kind: 'morning' as const,
      id: `morning:${date}`,
      at: zonedInstant(date, settings.outfitReadyTime, timeZone),
    };
  })
    .filter((morning) => morning.at.getTime() > now.getTime())
    .slice(0, MORNING_DAYS_AHEAD);
}

function eveningSort({
  now,
  timeZone,
  settings,
  todayAwaitsSort,
}: NotificationPlanInput): PlannedNotification[] {
  if (!settings.eveningSortNotification || !todayAwaitsSort) return [];
  const today = localDate(now, timeZone);
  return [
    {
      kind: 'eveningSort',
      id: `eveningSort:${today}`,
      at: zonedInstant(today, settings.eveningSortTime, timeZone),
    },
  ];
}

function laundryDry({ settings, dryingSince }: NotificationPlanInput): PlannedNotification[] {
  if (!settings.laundryDryNotification) return [];
  // Pieces hung in the same minute are one batch, with one notification.
  const batches = new Map<number, number>();
  for (const since of dryingSince) {
    const hungAt = Math.floor(since.getTime() / MINUTE_MS) * MINUTE_MS;
    const dryAt = hungAt + settings.dryingDelayHours * HOUR_MS;
    batches.set(dryAt, (batches.get(dryAt) ?? 0) + 1);
  }
  return [...batches].map(([dryAt, pieceCount]) => {
    const at = new Date(dryAt);
    return { kind: 'laundryDry', id: `laundryDry:${at.toISOString()}`, at, pieceCount };
  });
}
