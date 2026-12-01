import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../ui/Button';
import { useTheme } from '../../ui/theme';
import { finishOnboarding } from './finishOnboarding';
import { OnboardingPage } from './OnboardingPage';
import { bodyStyle, titleStyle } from './onboardingText';
import { WelcomeFrog } from './WelcomeFrog';

// 170 pt from the top of the 812 pt mockup, status bar included.
const SECTION_TOP = 126;

/**
 * The end of the onboarding (AL5): on to the burst add, or later. Without
 * the demo wardrobe (Tier 2), no « Essayer avec le dressing de démo ».
 */
export function ReadyScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <OnboardingPage
      footer={
        <>
          <Button
            label={t('onboarding.ready.burst')}
            icon="camera"
            fullWidth
            onPress={() => finishOnboarding('burstAdd')}
          />
          <View style={styles.later}>
            <Button
              label={t('onboarding.ready.later')}
              variant="plain"
              onPress={() => finishOnboarding('today')}
            />
          </View>
        </>
      }
    >
      <View style={styles.section}>
        <WelcomeFrog />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
          {t('onboarding.ready.title')}
        </Text>
        <Text style={[styles.body, { color: colors.inkSecondary }]}>
          {t('onboarding.ready.body')}
        </Text>
      </View>
    </OnboardingPage>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: 24, paddingTop: SECTION_TOP, alignItems: 'center' },
  later: { alignItems: 'center' },
  title: { ...titleStyle, marginTop: 26, textAlign: 'center' },
  body: { ...bodyStyle, marginTop: 12, maxWidth: 300, textAlign: 'center' },
});
