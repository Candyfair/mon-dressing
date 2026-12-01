import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../ui/Button';
import { Dots } from '../../ui/Dots';
import { IconButton } from '../../ui/IconButton';
import { useTheme } from '../../ui/theme';
import { fontFamilies, size, spacing } from '../../ui/tokens';
import { finishOnboarding } from './finishOnboarding';
import { OnboardingPage } from './OnboardingPage';

// Ville, Semaine type, Trajet.
export const STEP_COUNT = 3;
const HEADER_TOP = 6;

interface OnboardingStepProps {
  // 0 for the city, 1 for the week, 2 for the commute.
  step: number;
  title: string;
  intro: string;
  children: ReactNode;
  // « Continuer », when the step has one (the city goes on when chosen).
  onContinue?: () => void;
}

/**
 * A setup step of the onboarding (AL2 to AL4): « Retour », the step dots,
 * « Passer », then the title, its paragraph and the choice. Every choice is
 * saved at once, so going back or skipping loses nothing.
 */
export function OnboardingStep({ step, title, intro, children, onContinue }: OnboardingStepProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <OnboardingPage
      footer={
        onContinue ? (
          <Button label={t('onboarding.continue')} fullWidth onPress={onContinue} />
        ) : undefined
      }
    >
      <View style={styles.header}>
        <IconButton
          icon="chevronLeft"
          accessibilityLabel={t('onboarding.back')}
          onPress={() => router.back()}
        />
        <View style={styles.dots}>
          <Dots
            variant="steps"
            count={STEP_COUNT}
            index={step}
            accessibilityLabel={t('onboarding.step', { step: step + 1, count: STEP_COUNT })}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => finishOnboarding('today')}
          style={styles.skip}
        >
          <Text style={[styles.skipText, { color: colors.controlInk }]}>
            {t('onboarding.skip')}
          </Text>
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
          {title}
        </Text>
        <Text style={[styles.intro, { color: colors.inkSecondary }]}>{intro}</Text>
        {children}
      </ScrollView>
    </OnboardingPage>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: HEADER_TOP,
    paddingHorizontal: spacing.space16,
  },
  dots: { flex: 1, alignItems: 'center' },
  skip: { minHeight: size.sizeTap, paddingHorizontal: 4, justifyContent: 'center' },
  skipText: { fontFamily: fontFamilies.text, fontWeight: '600', fontSize: 14 },
  content: { paddingHorizontal: 24, paddingTop: 30, paddingBottom: spacing.space24 },
  title: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 32,
    letterSpacing: -0.64,
    lineHeight: 34.5,
  },
  intro: {
    marginTop: 14,
    marginBottom: spacing.space24,
    fontFamily: fontFamilies.text,
    fontSize: 15,
    lineHeight: 21.75,
  },
});
