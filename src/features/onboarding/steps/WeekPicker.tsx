import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { WeeklyProgram } from '../../../db/repositories/program';
import type { IsoWeekday } from '../../../domain/time';
import type { Activity } from '../../../domain/types';
import { SegmentedControl } from '../../../ui/SegmentedControl';
import { useTheme } from '../../../ui/theme';
import { fontFamilies } from '../../../ui/tokens';

const WEEKDAYS: readonly IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];
// Sport is a usage, not a day of the week template (AL3).
const WEEK_ACTIVITIES = ['office', 'remote', 'relax'] as const satisfies readonly Activity[];
const ROW_HEIGHT = 50;

interface WeekPickerProps {
  program: WeeklyProgram;
  onChange: (weekday: IsoWeekday, activity: Activity) => void;
}

/** « Votre semaine type » (AL3), also the « Semaine type » settings. */
export function WeekPicker({ program, onChange }: WeekPickerProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const segments = WEEK_ACTIVITIES.map((activity) => ({
    key: activity,
    label: t(`usages.activity.${activity}`),
  }));
  return (
    <View>
      {WEEKDAYS.map((weekday) => {
        const day = t(`settings.weekdays.${weekday}`);
        const activity = program[weekday];
        return (
          <View key={weekday} style={[styles.row, { borderColor: colors.divider }]}>
            <Text style={[styles.day, { color: colors.ink }]} numberOfLines={1}>
              {day}
            </Text>
            <SegmentedControl
              accessibilityLabel={day}
              segments={segments}
              selected={activity}
              onSelect={(chosen) => onChange(weekday, chosen)}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 8,
    rowGap: 4,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  day: { fontFamily: fontFamilies.text, fontWeight: '600', fontSize: 15 },
});
