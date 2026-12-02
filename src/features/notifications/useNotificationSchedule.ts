import { useEffect } from 'react';
import { AppState } from 'react-native';

import { rescheduleNotifications } from './scheduleNotifications';

/**
 * Keeps the scheduled notifications in line with the app: at launch, and
 * each time it leaves the screen, after whatever changed meanwhile (an
 * outfit validated or sorted, laundry hung, a setting).
 */
export function useNotificationSchedule(): void {
  useEffect(() => {
    void rescheduleNotifications();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') void rescheduleNotifications();
    });
    return () => subscription.remove();
  }, []);
}
