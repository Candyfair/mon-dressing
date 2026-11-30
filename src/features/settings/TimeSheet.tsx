import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { EditableSettings } from '../../db/repositories/settings';
import type { LocalTime } from '../../domain/time';
import { Sheet } from '../../ui/Sheet';
import { useTheme } from '../../ui/theme';
import { fontFamilies, spacing } from '../../ui/tokens';
import { Wheel } from '../../ui/Wheel';
import { HOURS, minuteIndex, MINUTES, parseClockTime, toLocalTime } from './clockTime';

export type TimeSetting = keyof Pick<
  EditableSettings,
  'outfitReadyTime' | 'officeDepartureTime' | 'officeReturnTime' | 'eveningSortTime'
>;

const HOUR_LABELS = HOURS.map(String);
const MINUTE_LABELS = MINUTES.map((minute) => String(minute).padStart(2, '0'));

interface TimeSheetProps {
  // The row's label, as the sheet's title (« Tenue prête à »).
  label: string;
  value: LocalTime;
  onChange: (time: LocalTime) => void;
  onClose: () => void;
}

/**
 * The selector of the Horaires rows: an hour wheel and a minute wheel (by
 * 5 minutes) that loop, saved as they settle. Not in the mockups: decided
 * with Candice on 30/11/2026, to review at the checkpoint.
 */
export function TimeSheet({ label, value, onChange, onClose }: TimeSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [time, setTime] = useState(() => {
    const { hour, minute } = parseClockTime(value);
    return { hour, minute: MINUTES[minuteIndex(minute)] ?? 0 };
  });
  const choose = (next: typeof time) => {
    setTime(next);
    onChange(toLocalTime(next));
  };
  return (
    <Sheet accessibilityLabel={label} onClose={onClose}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
        {label}
      </Text>
      <View style={styles.wheels}>
        <Wheel
          labels={HOUR_LABELS}
          index={time.hour}
          onIndexChange={(hour) => choose({ ...time, hour })}
          accessibilityLabel={t('settings.timeSheet.hours')}
        />
        <Text style={[styles.separator, { color: colors.ink }]} importantForAccessibility="no">
          {t('settings.timeSheet.separator')}
        </Text>
        <Wheel
          labels={MINUTE_LABELS}
          index={minuteIndex(time.minute)}
          onIndexChange={(index) => choose({ ...time, minute: MINUTES[index] ?? 0 })}
          accessibilityLabel={t('settings.timeSheet.minutes')}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 22,
    marginBottom: spacing.space16,
  },
  wheels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.space8,
    paddingBottom: spacing.space8,
  },
  separator: { fontFamily: fontFamilies.display, fontWeight: '600', fontSize: 22 },
});
