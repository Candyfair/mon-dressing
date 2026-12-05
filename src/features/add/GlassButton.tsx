import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { fontFamilies, radius, size, spacing } from '../../ui/tokens';
import { cameraColors } from './cameraColors';

interface CommonProps {
  onPress: () => void;
  disabled?: boolean;
  diameter?: number;
  /**
   * Over the camera's night veil (BA1, the burst camera): the lighter glass
   * fill. Without it, the dark scrim over the bare picture (the photo check).
   */
  onVeil?: boolean;
}

// Round icon button, which needs an accessible name, or text pill.
type GlassButtonProps = CommonProps &
  (
    | { icon: ReactNode; accessibilityLabel: string; label?: never }
    | { label: string; accessibilityLabel?: string; icon?: never }
  );

/**
 * Translucent control over the camera picture (mockups AG1 to AG3). The
 * mockups blur the picture behind it; a flat dark fill stands in until the
 * S6 blur decision (SPEC §14.1).
 */
export function GlassButton({
  onPress,
  accessibilityLabel,
  disabled = false,
  icon,
  label,
  diameter = size.sizeTap,
  onVeil = false,
}: GlassButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={Math.max(0, (size.sizeTap - diameter) / 2)}
      style={({ pressed }) => [
        styles.base,
        onVeil && styles.glass,
        icon
          ? { width: diameter, height: diameter }
          : { height: diameter, paddingHorizontal: spacing.space16 },
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      {icon ?? <Text style={styles.label}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.radiusFull,
    borderWidth: 1,
    borderColor: cameraColors.glassEdge,
    backgroundColor: cameraColors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glass: { backgroundColor: cameraColors.glass },
  dimmed: { opacity: 0.6 },
  label: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 14,
    color: cameraColors.ink,
  },
});
