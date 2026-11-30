import { StyleSheet, View } from 'react-native';

import { useTheme } from './theme';
import { size } from './tokens';

const HEIGHT = 30;
const KNOB = 24;

/**
 * The settings switch's look (design-system SettingsGroup). Decorative: the
 * row that holds it is the control, with the `switch` role and its label.
 */
export function Switch({ on }: { on: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.rail,
        { backgroundColor: on ? colors.select : colors.switchOff },
        on ? styles.on : styles.off,
      ]}
    >
      <View
        style={[styles.knob, { backgroundColor: colors.cream, shadowColor: colors.contactShadow }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    width: size.switchWidth,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    padding: (HEIGHT - KNOB) / 2,
    flexDirection: 'row',
  },
  on: { justifyContent: 'flex-end' },
  off: { justifyContent: 'flex-start' },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    shadowOpacity: 1,
    shadowRadius: 1.5,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
