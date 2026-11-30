import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from './Icon';
import { useTheme } from './theme';
import { fontFamilies, radius, size } from './tokens';

const BUTTON = 34;
const ICON = 16;
// The 34 pt buttons reach the 44 pt touch target.
const SLOP = (size.sizeTap - BUTTON) / 2;

interface StepperProps {
  // What is counted, for the screen reader (« T-shirt »).
  accessibilityLabel: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  // The value as read and shown (« 24 h »); the number by default.
  format?: (value: number) => string;
  step?: number;
}

/** A counter with « − » and « + » (design-system SettingsGroup, AN3). */
export function Stepper({
  accessibilityLabel,
  value,
  min,
  max,
  onChange,
  format = String,
  step = 1,
}: StepperProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const shown = format(value);
  const decrement = () => onChange(Math.max(min, value - step));
  const increment = () => onChange(Math.min(max, value + step));
  const button = (
    icon: 'minus' | 'plus',
    label: string,
    disabled: boolean,
    onPress: () => void,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={SLOP}
      onPress={onPress}
      style={[styles.button, { borderColor: colors.outlineEdge }, disabled && styles.disabled]}
    >
      <Icon name={icon} size={ICON} color={colors.controlInk} />
    </Pressable>
  );
  return (
    // An adjustable for screen readers: swipe up or down changes the value.
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: shown }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) =>
        nativeEvent.actionName === 'increment' ? increment() : decrement()
      }
      style={styles.stepper}
    >
      {button('minus', t('settings.less'), value <= min, decrement)}
      <Text style={[styles.value, { color: colors.ink }]}>{shown}</Text>
      {button('plus', t('settings.more'), value >= max, increment)}
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  button: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: radius.radiusFull,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  value: {
    minWidth: 22,
    textAlign: 'center',
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
});
