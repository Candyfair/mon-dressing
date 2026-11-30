import type { WeeklyProgram } from '../../db/repositories/program';
import { ACTIVITIES, type Activity } from '../../domain/types';

export interface ActivityDays {
  activity: Activity;
  days: number;
}

/**
 * How many days of the week each activity has, in the activities' order,
 * those with none left out. The rest days are implied (« Bureau 3 j · Télé
 * 2 j », AN1), unless the whole week is rest.
 */
export function weekSummary(program: WeeklyProgram): ActivityDays[] {
  const days = Object.values(program);
  const counted = ACTIVITIES.map((activity) => ({
    activity,
    days: days.filter((day) => day === activity).length,
  })).filter(({ days: count }) => count > 0);
  const working = counted.filter(({ activity }) => activity !== 'relax');
  return working.length > 0 ? working : counted;
}
