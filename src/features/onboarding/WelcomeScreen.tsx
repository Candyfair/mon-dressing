import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../ui/Button';
import { useTheme } from '../../ui/theme';
import { fontFamilies } from '../../ui/tokens';
import { OnboardingPage } from './OnboardingPage';
import { bodyStyle } from './onboardingText';
import { WelcomeFrog } from './WelcomeFrog';

// 150 pt and 470 pt from the top of the 812 pt mockup, status bar included.
const SECTION_TOP = 106;
const FROG_TOP = 426;

/**
 * First launch (AL1): the promise in one sentence. Without the demo
 * wardrobe (Tier 2), « Créer mon dressing » is the only way in.
 */
export function WelcomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <OnboardingPage
      footer={
        <Button
          label={t('onboarding.welcome.start')}
          fullWidth
          onPress={() => router.push('/onboarding/city')}
        />
      }
    >
      <View style={styles.section}>
        <Text style={[styles.brand, { color: colors.controlInk }]}>
          {t('onboarding.welcome.brand')}
        </Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
          {t('onboarding.welcome.title')}
        </Text>
        <Text style={[styles.body, { color: colors.inkSecondary }]}>
          {t('onboarding.welcome.body')}
        </Text>
      </View>
      <View style={[styles.frog, { top: insets.top + FROG_TOP }]}>
        <WelcomeFrog />
      </View>
    </OnboardingPage>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: 24, paddingTop: SECTION_TOP },
  brand: { fontFamily: fontFamilies.display, fontWeight: '600', fontSize: 18 },
  title: {
    marginTop: 14,
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 40,
    letterSpacing: -1.2,
    lineHeight: 40.8,
  },
  body: { ...bodyStyle, marginTop: 16 },
  // Where the mockup draws it, whatever the length of the title.
  frog: { position: 'absolute', right: 32 },
});
