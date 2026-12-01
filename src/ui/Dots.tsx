import { StyleSheet, View } from 'react-native';

import { useTheme } from './theme';
import { radius } from './tokens';

// Carousel dots (`md-dots`) and onboarding steps (`md-steps`).
const LOOKS = {
  carousel: { dot: 6, active: 16, gap: 5 },
  steps: { dot: 8, active: 22, gap: 6 },
} as const;

interface DotsProps {
  count: number;
  // Carousel: position in the cycle, back to the first dot after the last
  // one. Steps: the current step, the ones before it filled too.
  index: number;
  accessibilityLabel: string;
  variant?: keyof typeof LOOKS;
}

/** Position dots of a looping carousel, or the onboarding steps (design-system Dots). */
export function Dots({ count, index, accessibilityLabel, variant = 'carousel' }: DotsProps) {
  const { colors } = useTheme();
  const look = LOOKS[variant];
  const steps = variant === 'steps';
  return (
    <View
      accessible
      accessibilityRole={steps ? 'progressbar' : 'image'}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={steps ? { min: 1, max: count, now: index + 1 } : undefined}
      style={[styles.dots, { gap: look.gap }]}
    >
      {Array.from({ length: count }, (_, dot) => (
        <View
          key={dot}
          style={[
            styles.dot,
            {
              width: dot === index ? look.active : look.dot,
              height: look.dot,
              backgroundColor:
                dot === index || (steps && dot < index) ? colors.indicator : colors.indicatorOff,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', alignItems: 'center' },
  dot: { borderRadius: radius.radiusFull },
});
