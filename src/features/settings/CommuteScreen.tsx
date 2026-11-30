import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import type { CommuteMode } from '../../domain/types';
import { useTheme } from '../../ui/theme';
import { CommutePicker } from '../onboarding/steps/CommutePicker';
import { introStyle } from './introStyle';
import { SettingsPage } from './SettingsPage';
import { useSettingsData } from './useSettingsData';

/** « Trajet du bureau »: the AL4 choice, saved at each tap. */
export function CommuteScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { settings, update } = useSettingsData();
  const toggle = (mode: CommuteMode) =>
    update({
      commuteModes: settings.commuteModes.includes(mode)
        ? settings.commuteModes.filter((chosen) => chosen !== mode)
        : [...settings.commuteModes, mode],
    });
  return (
    <SettingsPage title={t('settings.commute.label')} backLabel={t('settings.backToSettings')}>
      <Text style={[styles.intro, { color: colors.inkSecondary }]}>
        {t('onboarding.commute.intro')}
      </Text>
      <CommutePicker modes={settings.commuteModes} onToggle={toggle} />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({ intro: introStyle });
