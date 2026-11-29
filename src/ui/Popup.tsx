import { type ComponentRef, type ReactNode, useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from './Button';
import { useTheme } from './theme';
import { fontFamilies, radius, spacing } from './tokens';

const SIDE = 32;

interface PopupProps {
  title: string;
  text: string;
  /** The piece concerned, large (garment-popup). */
  illustration?: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Centred confirmation of what cannot be undone (design-system/components/
 * Popup). Never stacked on a sheet: the sheet closes first. The safe way out
 * on the left, outlined and focused first; the action on the right, plum.
 */
export function Popup({
  title,
  text,
  illustration,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
}: PopupProps) {
  const { colors, shadows } = useTheme();
  const cancel = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    const node = cancel.current ? findNodeHandle(cancel.current) : null;
    if (typeof node === 'number') AccessibilityInfo.setAccessibilityFocus(node);
  }, []);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        entering={FadeIn}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        accessible={false}
        importantForAccessibility="no"
      />
      <View style={styles.centre} pointerEvents="box-none">
        <Animated.View
          entering={FadeIn}
          accessibilityRole="alert"
          accessibilityViewIsModal
          style={[
            styles.popup,
            {
              backgroundColor: colors.sheet,
              boxShadow: shadows.shadowPopup,
              // A hairline all around in dark mode (transparent in light).
              borderColor: colors.sheetEdge,
            },
          ]}
        >
          {illustration}
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
            {title}
          </Text>
          <Text style={[styles.text, { color: colors.inkSecondary }]}>{text}</Text>
          <View style={styles.buttons}>
            <View style={styles.button}>
              <Button
                ref={cancel}
                label={cancelLabel}
                onPress={onCancel}
                variant="outline"
                fullWidth
                dialog
              />
            </View>
            <View style={styles.button}>
              <Button
                label={confirmLabel}
                onPress={onConfirm}
                variant="destructive"
                fullWidth
                dialog
              />
            </View>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  popup: {
    marginHorizontal: SIDE,
    paddingTop: spacing.space16,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderRadius: radius.radiusPopup,
    borderWidth: 1,
    alignItems: 'center',
  },
  title: {
    marginTop: spacing.space8,
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 21,
    letterSpacing: -0.21,
    lineHeight: 24,
    textAlign: 'center',
  },
  text: {
    marginTop: spacing.space8,
    fontFamily: fontFamilies.text,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  buttons: { marginTop: 20, alignSelf: 'stretch', flexDirection: 'row', gap: spacing.space10 },
  button: { flex: 1 },
});
