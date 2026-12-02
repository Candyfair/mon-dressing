import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { EditableSettings } from '../../db/repositories/settings';
import { SettingsGroup } from '../../ui/SettingsGroup';
import { SettingsRow } from '../../ui/SettingsRow';
import {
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
 */
export function NotificationsGroup({ settings, update }: NotificationsGroupProps) {
  const { t } = useTranslation();
  const [refused, setRefused] = useState<NotificationSetting | null>(null);

  const toggle = async (key: NotificationSetting, on: boolean) => {
    if (on && !(await requestNotificationPermission())) {
      setRefused(key);
      return;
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
          hint={refused === key ? t('settings.notifications.refused') : undefined}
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
