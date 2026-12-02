import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import type { EditableSettings } from '../../db/repositories/settings';
import { SettingsGroup } from '../../ui/SettingsGroup';
import { SettingsRow } from '../../ui/SettingsRow';
import {
  notificationsAllowed,
  requestNotificationPermission,
  rescheduleNotifications,
} from '../notifications/scheduleNotifications';

const NOTIFICATION_ROWS = [
  { key: 'morningNotification', label: 'morning' },
  { key: 'eveningSortNotification', label: 'eveningSort' },
  { key: 'laundryDryNotification', label: 'laundryDry' },
] as const satisfies readonly { key: keyof EditableSettings; label: string }[];

type NotificationSetting = (typeof NOTIFICATION_ROWS)[number]['key'];

interface NotificationsGroupProps {
  settings: Pick<EditableSettings, NotificationSetting>;
  update: (patch: Partial<EditableSettings>) => void;
}

/**
 * Notifications (design spec 10), opt-in. The permission is asked when a
 * switch is turned on; refused, the switch stays off and its row says why.
 * Taken back later in the phone's settings, the rows still on say it too.
 */
export function NotificationsGroup({ settings, update }: NotificationsGroupProps) {
  const { t } = useTranslation();
  const [refused, setRefused] = useState<NotificationSetting | null>(null);
  // Null until the phone answers.
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    let mounted = true;
    const read = () =>
      void notificationsAllowed().then((answer) => {
        if (mounted) setAllowed(answer);
      });
    read();
    // Back from the phone's settings, where it may have changed.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const toggle = async (key: NotificationSetting, on: boolean) => {
    if (on) {
      const granted = await requestNotificationPermission();
      setAllowed(granted);
      if (!granted) {
        setRefused(key);
        return;
      }
    }
    setRefused(null);
    // Assigned by key: TypeScript checks `on` against every notification column.
    const patch: Partial<EditableSettings> = {};
    patch[key] = on;
    update(patch);
    void rescheduleNotifications();
  };

  return (
    <SettingsGroup title={t('settings.groups.notifications')}>
      {NOTIFICATION_ROWS.map(({ key, label }) => (
        <SettingsRow
          key={key}
          icon="bell"
          label={t(`settings.notifications.${label}`)}
          hint={
            allowed === false && (refused === key || settings[key])
              ? t('settings.notifications.refused')
              : undefined
          }
          control={{
            kind: 'switch',
            on: settings[key],
            onChange: (on) => void toggle(key, on),
          }}
        />
      ))}
    </SettingsGroup>
  );
}
