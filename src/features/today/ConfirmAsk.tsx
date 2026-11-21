import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, StyleSheet, Text, type TextStyle, View } from 'react-native';
import Animated, {
  cancelAnimation,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '../../ui/motion';
import { useTheme } from '../../ui/theme';
import { size } from '../../ui/tokens';

// The labels of the pills (« Portée aujourd’hui », the confirmations) start
// this far from their left edge; the confirmation's stops a few points
// before the check's round button.
export const PILL_LABEL_LEFT = 18;
const GAP = 4;
const ENDS = GAP + size.sizeCta;
// Wide enough for a pill's label at any text size: it is measured, not
// drawn, there.
export const MEASURE_ROOM = 480;

const { validation } = motion;
const instant = { duration: 0 };

type Widths = { line: number; first: number; second: number };

export interface ConfirmAsk {
  // The pill is open, for the button's name.
  asking: boolean;
  // Up to date within a tap, before the next render.
  isOpen: () => boolean;
  open: () => void;
  close: () => void;
  // 0: the round button; 1: the pill. Its label's opacity, apart; and the
  // whole button's, for the reduced-motion cross-fade.
  progress: SharedValue<number>;
  labelProgress: SharedValue<number>;
  opacity: SharedValue<number>;
  // « Il manque un bas · Valider quand même ? », also announced.
  name: string;
  // Its two parts, one per line when the room is short; the second may be
  // left out (« Ranger le reste ? »).
  first: string;
  second: string | null;
  // The pill's width, and its label's, on one line when the room allows it.
  width: number;
  textWidth: number;
  oneLine: boolean;
  measure: (key: keyof Widths, width: number) => void;
}

/**
 * A confirmation in place (design spec 01, « Validation de la tenue »): a
 * first tap stretches the button into a pill of two parts, such as « Il
 * manque un bas · Valider quand même ? », announced; it folds back after a
 * while, or when what it asks about changes.
 */
export function useConfirmAsk({
  first,
  second,
  sentence = false,
  resetKey,
  reducedMotion,
  room,
}: {
  // What the pill says, and what it asks; or the question alone.
  first: string;
  second?: string;
  // The two parts are one sentence, always on two lines: « Ranger le reste /
  // et terminer ? » (Candice, 21/11/2026: on one line it ran into the icon).
  sentence?: boolean;
  // When it changes, the question no longer holds: the pill folds back.
  resetKey: string;
  reducedMotion: boolean;
  // How wide the pill may grow from the button's right edge (pt).
  room: number;
}): ConfirmAsk {
  const { t } = useTranslation();
  const progress = useSharedValue(0);
  const labelProgress = useSharedValue(0);
  const opacity = useSharedValue(1);
  const [asking, setAsking] = useState(false);
  const askingNow = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const name =
    second === undefined
      ? first
      : sentence
        ? `${first} ${second}`
        : t('today.askPill', { first, second });

  const [widths, setWidths] = useState<Widths>({ line: 0, first: 0, second: 0 });
  const measure = (key: keyof Widths, width: number) =>
    setWidths((current) =>
      current[key] === Math.ceil(width) ? current : { ...current, [key]: Math.ceil(width) },
    );
  const oneLine = !sentence && PILL_LABEL_LEFT + widths.line + ENDS <= room;
  const textWidth = oneLine ? widths.line : Math.max(widths.first, widths.second);
  const width = Math.min(room, PILL_LABEL_LEFT + textWidth + ENDS);

  const move = (toOpen: boolean) => {
    cancelAnimation(progress);
    cancelAnimation(labelProgress);
    const target = toOpen ? 1 : 0;
    if (reducedMotion) {
      // The button fades out, changes, and fades back in.
      const fade = validation.stampFade;
      opacity.set(withSequence(withTiming(0, fade), withTiming(1, fade)));
      for (const value of [progress, labelProgress])
        value.set(withDelay(fade.duration, withTiming(target, instant)));
      return;
    }
    if (toOpen) {
      progress.set(withTiming(1, validation.askOpen));
      labelProgress.set(
        withDelay(validation.askLabelIn.delay, withTiming(1, validation.askLabelIn)),
      );
    } else {
      labelProgress.set(withTiming(0, validation.labelOut));
      progress.set(withTiming(0, validation.askClose));
    }
  };
  const close = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    if (!askingNow.current) return;
    askingNow.current = false;
    setAsking(false);
    move(false);
  };
  const open = () => {
    askingNow.current = true;
    setAsking(true);
    move(true);
    AccessibilityInfo.announceForAccessibility(name);
    timer.current = setTimeout(close, validation.askHold);
  };

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    close();
    // Runs when what the pill asks about changes only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  return {
    asking,
    isOpen: () => askingNow.current,
    open,
    close,
    progress,
    labelProgress,
    opacity,
    name,
    first,
    second: second ?? null,
    width,
    textWidth,
    oneLine,
    measure,
  };
}

/** The confirmation's label, inside the pill, on one line or two. */
export function AskLabel({
  ask,
  textStyle,
  color,
}: {
  ask: ConfirmAsk;
  textStyle: TextStyle;
  // Defaults to the ink on the action colour.
  color?: string;
}) {
  const { colors } = useTheme();
  const { labelProgress } = ask;
  const look = useAnimatedStyle(() => ({ opacity: labelProgress.get() }));
  const text = [textStyle, { color: color ?? colors.onAction }];
  return (
    <Animated.View
      style={[styles.label, { width: ask.textWidth }, look]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {ask.oneLine || ask.second === null ? (
        <Text numberOfLines={1} style={text}>
          {ask.name}
        </Text>
      ) : (
        <>
          <Text numberOfLines={1} style={text}>
            {ask.first}
          </Text>
          <Text numberOfLines={1} style={text}>
            {ask.second}
          </Text>
        </>
      )}
    </Animated.View>
  );
}

/**
 * Measures the confirmation's label, which is drawn at the measured width.
 * Kept out of the button, so that nothing it is drawn in limits it.
 */
export function AskMeasure({ ask, textStyle }: { ask: ConfirmAsk; textStyle: TextStyle }) {
  const lines = (
    [
      ['line', ask.name],
      ['first', ask.first],
      ['second', ask.second],
    ] as const
  ).filter((line): line is [keyof Widths, string] => line[1] !== null);
  return (
    <View
      style={styles.measure}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {lines.map(([key, text]) => (
        <Text
          key={key}
          numberOfLines={1}
          style={textStyle}
          onLayout={(event) => ask.measure(key, event.nativeEvent.layout.width)}
        >
          {text}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    position: 'absolute',
    top: 0,
    left: PILL_LABEL_LEFT,
    height: size.sizeCta,
    justifyContent: 'center',
  },
  measure: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: MEASURE_ROOM,
    alignItems: 'flex-start',
    opacity: 0,
  },
});
