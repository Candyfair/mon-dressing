import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from './Icon';
import { motion } from './motion';
import { useTheme } from './theme';
import { radius, size, spacing } from './tokens';

const CLOSE_DISTANCE = 80;
const CLOSE_VELOCITY = 800;
// A stretchable sheet opens at AJ1's height (top at 232 of 812 pt) and
// stretches to the sheet's highest (AJ2, design spec 08).
const STRETCH_OPEN = 1 - 232 / 812;
const STRETCH_FULL = 0.92;
const STRETCH_VELOCITY = 500;
// Android draws its navigation under the app: the content stays clear of it.
const ANDROID_NAV_GAP = spacing.space16;

interface SheetProps {
  accessibilityLabel: string;
  /**
   * Makes the sheet dismissible: scrim, close button, swipe down on the
   * handle. Without it the sheet is docked (burst type sheet: the screen
   * above it stays usable and "Reprendre" is the way out).
   */
  onClose?: () => void;
  /** Name of the close button; « Fermer » by default. */
  closeLabel?: string;
  /**
   * Opens at a set height and stretches up from the handle (garment sheet);
   * the content then fills the sheet and scrolls inside.
   */
  stretch?: boolean;
  /** Shown left of the handle, e.g. « Enregistré automatiquement ». */
  header?: ReactNode;
  children: ReactNode;
}

/**
 * Bottom sheet (design-system/components/Sheet). Height fits the content;
 * a long content scrolls inside. The swipe is caught by the top bar only,
 * so scrolling the content never closes the sheet.
 */
export function Sheet({
  accessibilityLabel,
  onClose,
  closeLabel,
  stretch = false,
  header,
  children,
}: SheetProps) {
  const { t } = useTranslation();
  const { colors, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  // Starts below the screen and rises by a translation: the sheet stays
  // anchored to the bottom while it rises. A layout animation aimed at a
  // place measured too early in a modal, passed it, then dropped back to the
  // bottom (Candice, 30/11).
  const offset = useSharedValue(windowHeight);
  useEffect(() => {
    offset.set(withTiming(0, motion.sheet.open));
  }, [offset]);
  const openHeight = windowHeight * STRETCH_OPEN;
  const fullHeight = windowHeight * STRETCH_FULL;
  const height = useSharedValue(openHeight);
  const startHeight = useSharedValue(openHeight);
  const paddingBottom =
    Platform.OS === 'android'
      ? Math.max(spacing.space24, insets.bottom + ANDROID_NAV_GAP)
      : Math.max(insets.bottom, spacing.space24);

  // Slides down below the screen, then tells the parent: closing by the
  // button, the scrim or a swipe looks the same (Candice, 30/11).
  const closing = useSharedValue(false);
  const close = () => {
    if (!onClose || closing.value) return;
    closing.value = true;
    offset.set(
      withTiming(windowHeight, motion.sheet.close, (finished) => {
        if (finished) scheduleOnRN(onClose);
      }),
    );
  };

  // Up stretches a stretchable sheet; down lowers it, then closes it.
  const swipe = Gesture.Pan()
    .enabled(onClose !== undefined)
    .onBegin(() => {
      if (closing.value) return;
      startHeight.value = height.value;
    })
    .onUpdate((event) => {
      if (closing.value) return;
      if (!stretch) {
        offset.set(Math.max(0, event.translationY));
        return;
      }
      const wanted = startHeight.value - event.translationY;
      height.value = Math.min(fullHeight, Math.max(openHeight, wanted));
      offset.set(Math.max(0, openHeight - wanted));
    })
    .onEnd((event) => {
      if (closing.value) return;
      if (
        onClose &&
        (offset.value > CLOSE_DISTANCE || (offset.value > 0 && event.velocityY > CLOSE_VELOCITY))
      ) {
        scheduleOnRN(close);
        return;
      }
      offset.set(withTiming(0, motion.sheet.settle));
      if (stretch) {
        const middle = (openHeight + fullHeight) / 2;
        const up =
          event.velocityY < -STRETCH_VELOCITY ||
          (event.velocityY <= STRETCH_VELOCITY && height.value > middle);
        height.value = withTiming(up ? fullHeight : openHeight, motion.sheet.settle);
      }
    });

  const followFinger = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }],
    ...(stretch ? { height: height.value } : {}),
  }));
  // The scrim fades in and out with the sheet.
  const scrimFade = useAnimatedStyle(() => ({
    opacity: interpolate(offset.value, [0, windowHeight], [1, 0]),
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {onClose ? (
        <Animated.View style={[StyleSheet.absoluteFill, scrimFade]}>
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
            onPress={close}
            accessible={false}
            importantForAccessibility="no"
          />
        </Animated.View>
      ) : null}
      <Animated.View
        accessibilityViewIsModal={onClose !== undefined}
        accessibilityLabel={accessibilityLabel}
        style={[
          styles.sheet,
          {
            backgroundColor: colors.sheet,
            borderColor: colors.sheetEdge,
            boxShadow: shadows.shadowSheet,
            paddingBottom,
          },
          followFinger,
        ]}
      >
        <GestureDetector gesture={swipe}>
          <View style={onClose ? styles.top : styles.dockedTop}>
            <View style={[styles.handle, { backgroundColor: colors.handle }]} />
            {header ? <View style={styles.header}>{header}</View> : null}
            {onClose ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={closeLabel ?? t('common.close')}
                onPress={close}
                hitSlop={(size.sizeTap - size.sizeClose) / 2}
                style={[styles.close, { backgroundColor: colors.controlFill }]}
              >
                <Icon name="close" size={18} color={colors.ink} />
              </Pressable>
            ) : null}
          </View>
        </GestureDetector>
        {stretch ? <View style={styles.stretched}>{children}</View> : children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '92%',
    paddingTop: spacing.space10,
    paddingHorizontal: 20,
    borderTopLeftRadius: radius.radiusSheet,
    borderTopRightRadius: radius.radiusSheet,
    borderTopWidth: 1,
  },
  // .md-sheet-top: room for the close button.
  top: { height: 40, alignItems: 'center' },
  dockedTop: { alignItems: 'center' },
  handle: { width: 40, height: 5, borderRadius: 3 },
  header: { position: 'absolute', left: 0, top: 12 },
  stretched: { flex: 1 },
  close: {
    position: 'absolute',
    right: -6,
    top: spacing.space10,
    width: size.sizeClose,
    height: size.sizeClose,
    borderRadius: radius.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
