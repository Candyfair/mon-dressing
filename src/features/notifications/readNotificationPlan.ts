import { dryingSince } from '../../db/repositories/garments';
import { daySort } from '../../db/repositories/outfits';
import { getSettings } from '../../db/repositories/settings';
import { getActiveWardrobe } from '../../db/repositories/wardrobes';
import type { SyncDatabase } from '../../db/types';
import { type PlannedNotification, planNotifications } from '../../domain/notifications';
import { localDate } from '../../domain/time';

/** The notifications to schedule now, from what the database holds. */
export function readNotificationPlan(db: SyncDatabase, now: Date): PlannedNotification[] {
  const settings = getSettings(db);
  const wardrobe = getActiveWardrobe(db);
  const sort = daySort(db, wardrobe.id, localDate(now, wardrobe.timeZone));
  return planNotifications({
    now,
    timeZone: wardrobe.timeZone,
    settings,
    // Only a validated outfit: a probable one is not a promise to sort.
    todayOutfit:
      sort.status !== 'validated' ? 'none' : sort.sortedAt === null ? 'validated' : 'sorted',
    dryingSince: dryingSince(db, wardrobe.id),
  });
}
