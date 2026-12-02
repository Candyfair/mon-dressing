import { Image } from 'expo-image';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import type { Mascot, TomorrowOutlook, TomorrowSky } from '../../domain/weather';
import { Icon, type IconName } from '../../ui/Icon';
import { motion } from '../../ui/motion';
import { useTheme } from '../../ui/theme';
import { fontFamilies, size, spacing } from '../../ui/tokens';
import frogCloudy from '../../../assets/mascot/frog-cloudy.png';
import frogCold from '../../../assets/mascot/frog-cold.png';
import frogHeatwave from '../../../assets/mascot/frog-heatwave.png';
import frogRain from '../../../assets/mascot/frog-rain.png';
import frogSnow from '../../../assets/mascot/frog-snow.png';
import frogSunny from '../../../assets/mascot/frog-sunny.png';
import frogWelcome from '../../../assets/mascot/frog-welcome.png';
import { joinList } from '../shared/joinList';

const FROGS: Record<Mascot | 'welcome', number> = {
  snow: frogSnow,
  rain: frogRain,
  heatwave: frogHeatwave,
  sunny: frogSunny,
  cloudy: frogCloudy,
  cold: frogCold,
  welcome: frogWelcome,
};

const SKY_ICONS: Record<TomorrowSky['kind'], IconName> = {
  snow: 'snowflake',
  rain: 'rainCloud',
  sunnyAllDay: 'sun',
  cloudy: 'cloud',
  clearSky: 'sun',
};

const LINE_ICON = 18;

/**
 * Once the evening sort is over (design spec 04, AA2): « Tout est rangé »,
 * tomorrow's weather and the frog dressed for it. `play` makes it rise into
 * place at its moment of the end animation; otherwise it is already there.
 */
export function SortEnding({
  tomorrow,
  play,
}: {
  tomorrow: TomorrowOutlook | null;
  play: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  // 0 → 1: rising into place, started with the rest of the end animation.
  const shown = useSharedValue(play ? 0 : 1);
  useEffect(() => {
    if (!play) return;
    const { message } = motion.sortEnd;
    shown.set(withDelay(message.delay, withTiming(1, message)));
    // Played once, when the sort ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const look = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [
      { translateY: reducedMotion ? 0 : motion.sortEnd.message.rise * (1 - shown.get()) },
    ],
  }));
  const mascot = tomorrow?.mascot ?? 'welcome';
  return (
    <Animated.View style={[styles.message, look]}>
      <Text
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        style={[styles.title, { color: colors.ink }]}
      >
        {t('today.sort.allPutAway')}
      </Text>
      {tomorrow ? (
        <View style={styles.line} accessible>
          <Icon name={SKY_ICONS[tomorrow.sky.kind]} size={LINE_ICON} color={colors.inkSecondary} />
          <Text style={[styles.lineText, { color: colors.inkSecondary }]}>
            {t('today.sort.tomorrow', {
              min: tomorrow.min,
              max: tomorrow.max,
              sky: skyText(tomorrow.sky, t),
            })}
          </Text>
        </View>
      ) : null}
      <Image
        source={FROGS[mascot]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t(`today.sort.mascot.${mascot}`)}
        style={styles.frog}
        contentFit="contain"
      />
    </Animated.View>
  );
}

function skyText(sky: TomorrowSky, t: TFunction): string {
  switch (sky.kind) {
    case 'rain':
      return sky.periods.length === 3
        ? t('today.sort.tomorrowSky.rainAllDay')
        : t('today.sort.tomorrowSky.rain', {
            periods: joinList(
              sky.periods.map((period) => t(`today.sort.period.${period}`)),
              t('today.and'),
            ),
          });
    case 'snow':
    case 'sunnyAllDay':
    case 'cloudy':
    case 'clearSky':
      return t(`today.sort.tomorrowSky.${sky.kind}`);
    default: {
      const exhaustive: never = sky;
      return exhaustive;
    }
  }
}

const styles = StyleSheet.create({
  message: {
    position: 'absolute',
    left: spacing.space24,
    right: spacing.space24,
    alignItems: 'center',
  },
  title: {
    fontFamily: fontFamilies.display,
    fontSize: 30,
    lineHeight: 33,
    fontWeight: '600',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  line: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
  lineText: { fontFamily: fontFamilies.text, fontSize: 15, lineHeight: 20, flexShrink: 1 },
  frog: { marginTop: 26, width: size.mascot, height: size.mascot },
});
