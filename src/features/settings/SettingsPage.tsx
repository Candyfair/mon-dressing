import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassStage } from '../../ui/GlassStage';
import { IconButton } from '../../ui/IconButton';
import { useTheme } from '../../ui/theme';
import { fontFamilies, size, spacing } from '../../ui/tokens';
import { WeatherBackground } from '../../ui/WeatherBackground';
import { useDayWeather } from '../today/useDayWeather';

const TITLE_TOP = 6;
// On Android the blurred cards over a scrolling list made the screen slow to
// open and to answer on the Galaxy A06 (Candice, 30/11): the same tint, more
// opaque, without the blur. iOS keeps the blur.
const GLASS_MODE = Platform.OS === 'android' ? 'tint' : 'blur';

interface SettingsPageProps {
  title: string;
  // « Retour à Aujourd’hui », « Retour aux réglages ».
  backLabel: string;
  children: ReactNode;
  // Over the whole screen, outside the scroll (a sheet).
  overlay?: ReactNode;
}

/** A settings screen: back button and title (AN1, AN3), then its content scrolls. */
export function SettingsPage({ title, backLabel, children, overlay }: SettingsPageProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { weather } = useDayWeather();
  return (
    <GlassStage mode={GLASS_MODE} behind={<WeatherBackground ambience={weather.ambience} />}>
      <View style={[styles.header, { paddingTop: insets.top + TITLE_TOP }]}>
        <IconButton
          icon="chevronLeft"
          accessibilityLabel={backLabel}
          onPress={() => router.back()}
        />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
          {title}
        </Text>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.space40 }]}
      >
        {children}
      </ScrollView>
      {overlay}
    </GlassStage>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: size.sizeTap,
    paddingHorizontal: spacing.space16,
    // The list scrolls under a gap, not right under the back button
    // (Candice, 30/11).
    paddingBottom: spacing.space14,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 30,
    letterSpacing: -0.6,
  },
  content: { paddingHorizontal: spacing.space16 },
});
