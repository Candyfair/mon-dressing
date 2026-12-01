import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import frogWelcome from '../../../assets/mascot/frog-welcome.png';
import { Button } from '../../ui/Button';
import { useTheme } from '../../ui/theme';
import { fontFamilies, size } from '../../ui/tokens';
import { OnboardingPage } from './OnboardingPage';

// 150 pt from the top of the 812 pt mockup, status bar included.
const SECTION_TOP = 106;

/**
 * First launch (AL1): the promise in one sentence. Without the demo
 * wardrobe (Tier 2), « Créer mon dressing » is the only way in.
 */
export function WelcomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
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
      <View style={styles.frogArea}>
        <Image
          source={frogWelcome}
          style={styles.frog}
          contentFit="contain"
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('today.sort.mascot.welcome')}
        />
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
  body: { marginTop: 16, fontFamily: fontFamilies.text, fontSize: 15, lineHeight: 21.75 },
  // Right-aligned, in the space left above the button.
  frogArea: { flex: 1, justifyContent: 'center', alignItems: 'flex-end', paddingRight: 32 },
  frog: { width: size.mascot, height: size.mascot },
});
