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

/**
 * Changes today's program only (SPEC §5.3): each field given replaces the
 * week's; one left out keeps what was set before, or the week's.
 */
export function setDayOverride(
  db: SyncDatabase,
  date: LocalDate,
  patch: Partial<DayOverrideInput>,
): void {
  // A field given as undefined is left out, like a missing one.
  const set = Object.fromEntries(
    Object.entries(patch)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, Array.isArray(value) ? [...value] : value]),
  ) as Partial<typeof dayOverrides.$inferInsert>;
  if (Object.keys(set).length === 0) return;
  db.insert(dayOverrides)
    .values({ date, ...set })
    .onConflictDoUpdate({ target: dayOverrides.date, set })
    .run();
}

/** « Revenir à la semaine type »: the date follows the weekly program again. */
export function clearDayOverride(db: SyncDatabase, date: LocalDate): void {
  db.delete(dayOverrides).where(eq(dayOverrides.date, date)).run();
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
