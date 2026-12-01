import type { Ref } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FocusTarget } from './accessibilityFocus';
import { Icon, type IconName } from './Icon';

import { type Theme, useTheme } from './theme';
import { fontFamilies, radius, size } from './tokens';

// Variants used so far (design-system/components/Button). Text styles from
// design-system/components/bundle.css (.md-button, .md-link).
// 'plain': text only, at the size of the other buttons (« Plus tard », AL5).
export type ButtonVariant = 'primary' | 'outline' | 'secondary' | 'link' | 'plain' | 'destructive';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Stretches to the parent width (bottom of a sheet). */
  fullWidth?: boolean;
  /** The lower height of a popup's two buttons (size-button-dialog). */
  dialog?: boolean;
  /** Fixed theme for a screen that ignores the system one (the always-dark camera). */
  theme?: Theme;
  /** To move the accessibility focus onto it (a popup's safe way out). */
  ref?: Ref<FocusTarget>;
  /** Before the label (« Commencer l’ajout en rafale »). */
  icon?: IconName;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  fullWidth = false,
  dialog = false,
  theme,
  ref,
  icon,
}: ButtonProps) {
  const systemTheme = useTheme();
  const { colors } = theme ?? systemTheme;
  const look = (() => {
    switch (variant) {
      case 'primary':
        return disabled
          ? { container: { backgroundColor: colors.actionDisabled }, text: colors.onActionDisabled }
          : { container: { backgroundColor: colors.action }, text: colors.onAction };
      case 'outline':
        return {
          container: { borderWidth: 1, borderColor: colors.outlineEdge },
          text: colors.controlInk,
        };
      case 'secondary':
        return {
          container: [styles.secondary, { borderColor: colors.secondaryEdge }],
          text: colors.secondary,
        };
      case 'link':
        return { container: styles.link, text: colors.controlInk };
      case 'plain':
        return { container: styles.plain, text: colors.controlInk };
      // Plum, never red, and only after a confirmation popup.
      case 'destructive':
        return { container: { backgroundColor: colors.destructive }, text: colors.cream };
      default: {
        const unreachable: never = variant;
        throw new Error(`Unknown button variant ${String(unreachable)}`);
      }
    }
  })();

  const text = (
    <Text
      style={[
        variant === 'link' ? styles.linkText : styles.text,
        variant === 'secondary' && styles.secondaryText,
        icon && styles.shrink,
        { color: look.text },
      ]}
    >
      {label}
    </Text>
  );

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        variant === 'link' || variant === 'plain' ? null : styles.pill,
        fullWidth && styles.fullWidth,
        dialog && styles.dialog,
        look.container,
        pressed && styles.pressed,
      ]}
    >
      {icon ? (
        <View style={styles.withIcon}>
          <Icon name={icon} size={20} color={look.text} />
          {text}
        </View>
      ) : (
        text
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: size.sizeButton,
    paddingHorizontal: 22,
    borderRadius: radius.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: { alignSelf: 'stretch' },
  dialog: { minHeight: size.sizeButtonDialog },
  secondary: { minHeight: size.sizeTap, paddingHorizontal: 18, borderWidth: 1 },
  link: { minHeight: size.sizeTap, paddingHorizontal: 4, justifyContent: 'center' },
  plain: { minHeight: size.sizeTap, paddingHorizontal: 4, justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  withIcon: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shrink: { flexShrink: 1 },
  // Wraps on two lines at 200 % text size rather than truncating (Button README).
  text: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 15,
    textAlign: 'center',
  },
  secondaryText: { fontSize: 14.5 },
  linkText: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
});
