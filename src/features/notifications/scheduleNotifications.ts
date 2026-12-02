import {
  AndroidImportance,
  cancelAllScheduledNotificationsAsync,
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

/**
 * Asks for the permission when a notification switch is turned on, never
 * before. False when refused, now or earlier.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  const current = await getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const answer = await requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return answer.granted;
}

let queue: Promise<void> = Promise.resolve();

/**
 * Cancels every scheduled notification and schedules the plan again. Runs
 * one at a time, so two quick calls never mix their lists.
 */
export function rescheduleNotifications(): Promise<void> {
  queue = queue.then(reschedule).catch((error: unknown) => {
    // A notification missed is not worth breaking the app for.
    console.warn('Notifications not scheduled', error);
  });
  return queue;
}

async function reschedule(): Promise<void> {
  await cancelAllScheduledNotificationsAsync();
  const plan = readNotificationPlan(db, new Date());
  if (plan.length === 0) return;
  // Refused since, in the phone's settings: nothing to schedule.
  if (!(await getPermissionsAsync()).granted) return;
  if (Platform.OS === 'android') {
    await setNotificationChannelAsync(CHANNEL_ID, {
      name: i18n.t('notifications.channel'),
      importance: AndroidImportance.DEFAULT,
    });
  }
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
}

function contentOf(notification: PlannedNotification): NotificationContentInput {
  switch (notification.kind) {
    case 'morning':
    case 'eveningSort':
      return {
        title: i18n.t(`notifications.${notification.kind}.title`),
        body: i18n.t(`notifications.${notification.kind}.body`),
      };
    case 'laundryDry':
      return {
        title: i18n.t('notifications.laundryDry.title'),
        body: i18n.t('notifications.laundryDry.body', { count: notification.pieceCount }),
      };
    default: {
      const unknown: never = notification;
      throw new Error(`Unknown notification ${JSON.stringify(unknown)}`);
    }
  }
}
