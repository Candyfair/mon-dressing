import { StyleSheet } from 'react-native';
import Animated, { FadeIn, Keyframe, useReducedMotion } from 'react-native-reanimated';

import type { SortDestination } from '../../domain/lifecycle';
import { Icon, type IconName } from '../../ui/Icon';
import { motion } from '../../ui/motion';
import { useTheme } from '../../ui/theme';
import { size } from '../../ui/tokens';

const ICON = 15;

// Two tints by outcome (SortCard): to the laundry, or put off until another day.
const SORT_ICONS: Record<SortDestination, { icon: IconName; laundry: boolean }> = {
  dirty: { icon: 'washingMachine', laundry: true },
  airing: { icon: 'airing', laundry: false },
  stored: { icon: 'wardrobe', laundry: false },
};

/**
 * A piece's choice at the evening sort, 28 pt at its top right. It grows past
 * its size and settles when it appears, after `delay` when several appear
 * one after the other (« Ranger le reste »), unless `still`. Decorative: the piece's name
 * says the choice.
 */
export function SortIcon({
  choice,
  delay = 0,
  still = false,
}: {
  choice: SortDestination;
  delay?: number;
  // Already there: it does not pop (the end of the sort).
  still?: boolean;
}) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const { icon, laundry } = SORT_ICONS[choice];
  const { iconPop } = motion.sort;
  const pop = new Keyframe({
    0: { transform: [{ scale: 0 }] },
    [iconPop.peak * 100]: { transform: [{ scale: iconPop.overshoot }] },
    100: { transform: [{ scale: 1 }] },
  })
    .duration(iconPop.duration)
    .delay(delay);
  return (
    <Animated.View
      entering={
        still
          ? undefined
          : reducedMotion
            ? FadeIn.duration(motion.carousel.crossFade.duration)
            : pop
      }
      style={[
        styles.badge,
        { backgroundColor: laundry ? colors.sortLingeBg : colors.sortReporteBg },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon name={icon} size={ICON} color={laundry ? colors.sortLinge : colors.sortReporte} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: size.sizeBadge,
    height: size.sizeBadge,
    borderRadius: size.sizeBadge / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
