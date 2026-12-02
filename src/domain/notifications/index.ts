// The local notifications to schedule (SPEC §9.8, opt-in). Pure: the clock,
// the settings, the day's outfit and the drying pieces are passed in. The app
// schedules this list and drops what it no longer holds, at launch and each
// time it leaves the screen.
import { dryAt } from '../lifecycle';
import { addDays, localDate, localTime, type LocalTime, zonedInstant } from '../time';

// Mornings scheduled ahead: the app may stay closed a few days. Far below
// the 64 notifications iOS keeps per app. Dated one by one rather than a
// daily repeat, which would follow the phone's time zone, not the wardrobe's.
export const MORNING_DAYS_AHEAD = 7;

export type PlannedNotification =
  // « Tenue du matin », every day at `outfitReadyTime`, except a day whose
  // outfit is already validated.
  | { kind: 'morning'; id: string; at: Date }
  // « Rappel du tri du soir », today at `eveningSortTime`, while the day's
  // validated outfit is not sorted.
  | { kind: 'eveningSort'; id: string; at: Date }
  // « Linge sec », when a batch of drying pieces is dry (in the morning at night).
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
  // Today's outfit: not validated yet, validated, or validated and sorted.
  todayOutfit: 'none' | 'validated' | 'sorted';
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

function mornings({
  now,
  timeZone,
  settings,
  todayOutfit,
}: NotificationPlanInput): PlannedNotification[] {
  if (!settings.morningNotification) return [];
  const today = localDate(now, timeZone);
  // Today's morning when it is still to come and the outfit not validated
  // yet (Candice, 02/12/2026), then the next days.
  const first = todayOutfit === 'none' ? 0 : 1;
  return Array.from({ length: MORNING_DAYS_AHEAD + 1 - first }, (_, index) => {
    const offset = first + index;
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
  todayOutfit,
}: NotificationPlanInput): PlannedNotification[] {
  if (!settings.eveningSortNotification || todayOutfit !== 'validated') return [];
  const today = localDate(now, timeZone);
  return [
    {
      kind: 'eveningSort',
      id: `eveningSort:${today}`,
      at: zonedInstant(today, settings.eveningSortTime, timeZone),
    },
  ];
}

function laundryDry({
  now,
  timeZone,
  settings,
  dryingSince,
}: NotificationPlanInput): PlannedNotification[] {
  if (!settings.laundryDryNotification) return [];
  // One notification per moment: pieces hung together, or dry the same
  // night, are told together.
  const batches = new Map<number, number>();
  for (const since of dryingSince) {
    const dry = dryAt(since, settings.dryingDelayHours);
    // Already dry: the Laundry shows it.
    if (dry.getTime() <= now.getTime()) continue;
    const at = outOfNight(dry, settings.outfitReadyTime, timeZone).getTime();
    batches.set(at, (batches.get(at) ?? 0) + 1);
  }
  return [...batches].map(([time, pieceCount]) => {
    const at = new Date(time);
    return { kind: 'laundryDry', id: `laundryDry:${at.toISOString()}`, at, pieceCount };
  });
}

// Nothing is told at night (Candice, 02/12/2026): from NIGHT_START to the
// outfit time, the notification waits for the outfit time.
const NIGHT_START: LocalTime = '22:00';

function outOfNight(instant: Date, outfitReadyTime: LocalTime, timeZone: string): Date {
  const date = localDate(instant, timeZone);
  const time = localTime(instant, timeZone);
  // `HH:mm` strings compare in time order.
  if (time >= NIGHT_START) return zonedInstant(addDays(date, 1), outfitReadyTime, timeZone);
  if (time < outfitReadyTime) return zonedInstant(date, outfitReadyTime, timeZone);
  return instant;
}
