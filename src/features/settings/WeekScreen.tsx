import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { useTheme } from '../../ui/theme';
import { WeekPicker } from '../onboarding/steps/WeekPicker';
import { SettingsPage } from './SettingsPage';
import { introStyle } from './introStyle';
import { useSettingsData } from './useSettingsData';

/** « Semaine type »: the AL3 week, saved at each choice. */
export function WeekScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { program, setWeekday } = useSettingsData();
  return (
    <SettingsPage title={t('settings.week.label')} backLabel={t('settings.backToSettings')}>
      <Text style={[styles.intro, { color: colors.inkSecondary }]}>
        {t('onboarding.week.intro')}
      </Text>
      <WeekPicker program={program} onChange={setWeekday} />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({ intro: introStyle });
