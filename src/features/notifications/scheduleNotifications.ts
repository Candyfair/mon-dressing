import {
  AndroidImportance,
  cancelAllScheduledNotificationsAsync,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  type NotificationContentInput,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from 'expo-notifications';
import { Platform } from 'react-native';

import { db } from '../../db/client';
import type { PlannedNotification } from '../../domain/notifications';
import i18n from '../../i18n';
import { readNotificationPlan } from './readNotificationPlan';

// The one Android channel, named in the phone's settings.
const CHANNEL_ID = 'reminders';

/** Whether notifications may show, as set in the phone's settings. */
export async function notificationsAllowed(): Promise<boolean> {
  return (await getPermissionsAsync()).granted;
}

/**
 * Asks for the permission when a notification switch is turned on, never
 * before. False when refused, now or earlier.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  const current = await getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  // Android 13 may not show the prompt before the app has a channel.
  await ensureChannel();
  const answer = await requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return answer.granted;
}

let queue: Promise<void> = Promise.resolve();

/**
 * Schedules the plan, then cancels what it no longer holds. Runs one at a
 * time, so two quick calls never mix their lists.
 */
export function rescheduleNotifications(): Promise<void> {
  queue = queue.then(reschedule).catch((error: unknown) => {
    // A notification missed is not worth breaking the app for.
    console.warn('Notifications not scheduled', error);
  });
  return queue;
}

async function reschedule(): Promise<void> {
  // Refused, or taken back in the phone's settings: nothing can show.
  if (!(await notificationsAllowed())) {
    await cancelAllScheduledNotificationsAsync();
    return;
  }
  const plan = readNotificationPlan(db, new Date());
  if (plan.length > 0) await ensureChannel();
  // Scheduled first: the same identifier replaces the earlier one. The app
  // may be suspended at any step after it leaves the screen, and an
  // interrupted run keeps the earlier notifications instead of none.
  for (const notification of plan) {
    await scheduleNotificationAsync({
      identifier: notification.id,
      content: contentOf(notification),
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: notification.at,
        channelId: CHANNEL_ID,
      },
    });
  }
  const planned = new Set(plan.map(({ id }) => id));
  for (const { identifier } of await getAllScheduledNotificationsAsync()) {
    if (!planned.has(identifier)) await cancelScheduledNotificationAsync(identifier);
  }
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await setNotificationChannelAsync(CHANNEL_ID, {
    name: i18n.t('notifications.channel'),
    importance: AndroidImportance.DEFAULT,
  });
}

// The phone's usual sound, on iOS as on the Android channel.
const SOUND = 'default';

function contentOf(notification: PlannedNotification): NotificationContentInput {
  switch (notification.kind) {
    case 'morning':
    case 'eveningSort':
      return {
        title: i18n.t(`notifications.${notification.kind}.title`),
        body: i18n.t(`notifications.${notification.kind}.body`),
        sound: SOUND,
      };
    case 'laundryDry':
      return {
        title: i18n.t('notifications.laundryDry.title'),
        body: i18n.t('notifications.laundryDry.body', { count: notification.pieceCount }),
        sound: SOUND,
      };
    default: {
      const unknown: never = notification;
      throw new Error(`Unknown notification ${JSON.stringify(unknown)}`);
    }
  }
}
