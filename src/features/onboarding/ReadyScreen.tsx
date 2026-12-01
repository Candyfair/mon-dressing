import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import frogWelcome from '../../../assets/mascot/frog-welcome.png';
import { Button } from '../../ui/Button';
import { useTheme } from '../../ui/theme';
import { fontFamilies, size } from '../../ui/tokens';
import { finishOnboarding } from './finishOnboarding';
import { OnboardingPage } from './OnboardingPage';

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
              variant="link"
              onPress={() => finishOnboarding('today')}
            />
          </View>
        </>
      }
    >
      <View style={styles.section}>
        <Image
          source={frogWelcome}
          style={styles.frog}
          contentFit="contain"
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('today.sort.mascot.welcome')}
        />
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
  frog: { width: size.mascot, height: size.mascot },
  title: {
    marginTop: 26,
    textAlign: 'center',
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 32,
    letterSpacing: -0.64,
    lineHeight: 34.5,
  },
  body: {
    marginTop: 12,
    maxWidth: 300,
    textAlign: 'center',
    fontFamily: fontFamilies.text,
    fontSize: 15,
    lineHeight: 21.75,
  },
});
