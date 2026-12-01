import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassStage } from '../../ui/GlassStage';
import { WeatherBackground } from '../../ui/WeatherBackground';

// The halos of the onboarding mockups, eucalyptus and sage: the colours of
// the rain ambience, with no weather known yet.
const AMBIENCE = 'rain';

interface OnboardingPageProps {
  children: ReactNode;
  // Pinned at the bottom of the screen, out of the scroll (the main button).
  footer?: ReactNode;
}

/** An onboarding screen (design spec 09): its background, its content, its bottom buttons. */
export function OnboardingPage({ children, footer }: OnboardingPageProps) {
  const insets = useSafeAreaInsets();
  return (
    <GlassStage behind={<WeatherBackground ambience={AMBIENCE} />}>
      <View style={[styles.page, { paddingTop: insets.top }]}>{children}</View>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + FOOTER_BOTTOM }]}>
          {footer}
        </View>
      ) : null}
    </GlassStage>
  );
}

// 48 pt from the bottom of the 812 pt mockups, home indicator included.
const FOOTER_BOTTOM = 14;

const styles = StyleSheet.create({
  page: { flex: 1 },
  footer: { paddingHorizontal: 24, paddingTop: 12, gap: 10 },
});
