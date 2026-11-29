import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';

import { Glass } from '../../ui/Glass';
import { Icon, type IconName } from '../../ui/Icon';
import { useTheme } from '../../ui/theme';
import { fontFamilies, size } from '../../ui/tokens';
import { AskLabel, AskMeasure, useConfirmAsk } from './ConfirmAsk';
import { useDash, useImpact } from './sortButtonMotion';
import { ValidationBurst } from '../../ui/ValidationBurst';

const ICON = 26;

export interface AskQuestion {
  first: string;
  second?: string;
  // One sentence on two lines, rather than « first · second ».
  sentence?: boolean;
  // When it changes, the question no longer holds: the pill folds back.
  resetKey: string;
}

interface AskButtonProps {
  icon: IconName;
  accessibilityLabel: string;
  // Solid for the main action; « Ranger le reste » takes the tint of the
  // Ranger icon on a piece, so as not to read as the main action
  // (Candice, 21/11/2026).
  variant: 'solid' | 'putOff';
  // Asked on a first tap, before acting on the second; null acts at once.
  ask: AskQuestion | null;
  onPress: () => void;
  // How wide the pill may grow from the button's right edge (pt).
  room: number;
  onAskingChange?: (asking: boolean) => void;
  // Taps do nothing (« Ranger le reste » while its icons appear).
  disabled?: boolean;
  // Each new value dashes it `right` pt onto the main button, where it melts
  // (« Ranger le reste »)...
  dash?: { key: number; right: number };
  // ...and makes the main button take the blow, then react as on the
  // morning's validation (« Terminer le tri »).
  impact?: number;
}

/**
 * A round button of the evening sort (« Ranger le reste », « Terminer le
 * tri »). When it has a question, a first tap stretches it to the left into
 * a pill that asks it, announced, like the confirmation of an incomplete
 * outfit; a second tap acts, and the pill folds back on its own. Its parent
 * should span the room the pill may take: Android only sends a touch to a
 * child inside its parent's bounds.
 */
export function AskButton({
  icon,
  accessibilityLabel,
  variant,
  ask,
  onPress,
  room,
  onAskingChange,
  disabled = false,
  dash,
  impact = 0,
}: AskButtonProps) {
  const { colors, shadows } = useTheme();
  const reducedMotion = useReducedMotion();
  const pill = useConfirmAsk({
    first: ask?.first ?? '',
    second: ask?.second,
    sentence: ask?.sentence,
    resetKey: ask?.resetKey ?? '',
    reducedMotion,
    room,
  });
  const { progress, opacity, width: pillWidth } = pill;

  useEffect(() => onAskingChange?.(pill.asking), [onAskingChange, pill.asking]);

  const dashLook = useDash(dash?.key ?? 0, dash?.right ?? 0, reducedMotion);
  const { shape, ringLook, burst } = useImpact(impact, reducedMotion);

  const press = () => {
    if (disabled) return;
    if (ask !== null && !pill.isOpen()) {
      pill.open();
      return;
    }
    pill.close();
    onPress();
  };

  const width = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    width: size.sizeCta + (pillWidth - size.sizeCta) * progress.get(),
  }));
  const ink = variant === 'solid' ? colors.onAction : colors.sortReporte;

  return (
    <Animated.View style={dashLook}>
      <ValidationBurst progress={burst} style={styles.burst} />
      <Animated.View
        style={[styles.ring, { borderColor: colors.action }, ringLook]}
        pointerEvents="none"
      />
      <Animated.View style={shape}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={pill.asking ? pill.name : accessibilityLabel}
          // The whole pill takes the second tap, not only the round button.
          hitSlop={{ left: pill.asking ? Math.max(0, pill.width - size.sizeCta) : 0 }}
          onPress={press}
        >
          <Animated.View style={[styles.button, width]}>
            {variant === 'solid' ? (
              <View
                style={[
                  styles.pill,
                  { backgroundColor: colors.action, boxShadow: shadows.shadowCta },
                ]}
              />
            ) : (
              <Glass
                style={[
                  styles.pill,
                  { borderColor: colors.glassEdge, borderWidth: 1, boxShadow: shadows.shadowGlass },
                ]}
              >
                <View
                  style={[StyleSheet.absoluteFill, { backgroundColor: colors.sortReporteBg }]}
                />
              </Glass>
            )}
            <AskLabel ask={pill} textStyle={styles.labelText} color={ink} />
            <View style={styles.centre}>
              <Icon name={icon} size={ICON} color={ink} />
            </View>
          </Animated.View>
        </Pressable>
      </Animated.View>
      <AskMeasure ask={pill} textStyle={styles.labelText} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // The pill grows from the right edge, where the icon stays.
  button: { width: size.sizeCta, height: size.sizeCta, alignSelf: 'flex-end' },
  pill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: size.sizeCta / 2,
  },
  labelText: { fontFamily: fontFamilies.text, fontSize: 14.5, fontWeight: '600' },
  // The ring and the dots leave the round button, at the right edge.
  ring: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: size.sizeCta,
    height: size.sizeCta,
    borderRadius: size.sizeCta / 2,
    borderWidth: 2,
  },
  burst: { position: 'absolute', right: size.sizeCta / 2, top: size.sizeCta / 2 },
  centre: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: size.sizeCta,
    height: size.sizeCta,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
