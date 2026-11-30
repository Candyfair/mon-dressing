import { eq } from 'drizzle-orm';

import type { DayOverrideInput } from '../../domain/engine';
import { type IsoWeekday, isoWeekday, type LocalDate } from '../../domain/time';
import type { Activity } from '../../domain/types';
import { dayOverrides, weeklyProgram } from '../schema';
import type { SyncDatabase } from '../types';

export interface DayProgram {
  // The weekly program's activity for the date's weekday; null before onboarding.
  weekdayActivity: Activity | null;
  // The one-off change made for that date, if any (SPEC §5.3).
  override: DayOverrideInput | null;
}

/** What resolveDayContext needs for a date. */
export function dayProgram(db: SyncDatabase, date: LocalDate): DayProgram {
  const weekday = db
    .select({ activity: weeklyProgram.activity })
    .from(weeklyProgram)
    .where(eq(weeklyProgram.weekday, isoWeekday(date)))
    .get();
  const override = db.select().from(dayOverrides).where(eq(dayOverrides.date, date)).get();
  return {
    weekdayActivity: weekday?.activity ?? null,
    override: override
      ? {
          activity: override.activity,
          commuteModes: override.commuteModes,
          occasion: override.occasion,
        }
      : null,
  };
}

function isIsoWeekday(value: number): value is IsoWeekday {
  return Number.isInteger(value) && value >= 1 && value <= 7;
}

export type WeeklyProgram = Record<IsoWeekday, Activity | null>;

/** The activity of each weekday; null for a day not set yet (before onboarding). */
export function getWeeklyProgram(db: SyncDatabase): WeeklyProgram {
  const program: WeeklyProgram = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null };
  for (const { weekday, activity } of db.select().from(weeklyProgram).all()) {
    if (isIsoWeekday(weekday)) program[weekday] = activity;
  }
  return program;
}

/** « Semaine type »: the activity a weekday opens on (SPEC §5.2). */
export function setWeekdayActivity(
  db: SyncDatabase,
  weekday: IsoWeekday,
  activity: Activity,
): void {
  db.insert(weeklyProgram)
    .values({ weekday, activity })
    .onConflictDoUpdate({ target: weeklyProgram.weekday, set: { activity } })
    .run();
}
