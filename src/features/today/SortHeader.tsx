import { router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import type { SortDestination } from '../../domain/lifecycle';
import { Glass } from '../../ui/Glass';
import { Icon } from '../../ui/Icon';
import { motion } from '../../ui/motion';
import { IconButton } from '../../ui/IconButton';
import { useTheme } from '../../ui/theme';
import { fontFamilies, radius, spacing, typography } from '../../ui/tokens';
import { HEADER_TOP_MAX_MULTIPLIER } from './headerFit';

const TOP_ROW = 44;
// SortCard: a glass card 343 × 84 pt, with a 48 pt progress ring.
const CARD_HEIGHT = 84;
const RING = 48;
const RING_RADIUS = 17;
const RING_STROKE = 4;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const DONE_CHECK = 22;
const LEAF = 24;
const FLIP_PERSPECTIVE = 600;
// iOS hides what goes behind the screen's plane: a card turning in depth
// loses one half, then the other. There it turns flat, with the same
// perspective drawn by a projection that leaves every point at depth 0.
const FLAT_FLIP = Platform.OS === 'ios';

/** The card turned `angle` degrees about its horizontal axis, seen in perspective. */
function flipTransform(angle: number) {
  'worklet';
  if (!FLAT_FLIP) {
    return [{ perspective: FLIP_PERSPECTIVE }, { rotateX: `${angle}deg` }];
  }
  const rad = (angle * Math.PI) / 180;
  // Columns as CATransform3D: y shrinks by the cosine, and the far half
  // shrinks further through w, as the perspective would; z stays 0.
  return [
    {
      matrix: [
        1,
        0,
        0,
        0,
        0,
        Math.cos(rad),
        0,
        -Math.sin(rad) / FLIP_PERSPECTIVE,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
      ],
    },
  ];
}
export const SORT_HEADER_HEIGHT = TOP_ROW + spacing.space8 + CARD_HEIGHT;

const SUMMARY_ORDER: readonly SortDestination[] = ['dirty', 'airing', 'stored'];

type SortHeaderProps = {
  date: string;
} &
  // `failed`: « Terminer le tri » could not write the sort.
  (
    | { phase: 'sort'; sorted: number; total: number; failed: boolean }
    // `total`: the pieces worn and sorted. `washes`: aired today, and this month
    // with today. `play`: the end animation, else its final state.
    | {
        phase: 'sorted';
        summary: Record<SortDestination, number>;
        total: number;
        washes: { today: number; month: number };
        play: boolean;
      }
  );

/**
 * Today's header during the evening sort (design spec 04, SortCard): the date
 * and the settings, then the card in place of the program and the weather.
 */
export function SortHeader(props: SortHeaderProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { date, total } = props;
  const sorting = props.phase === 'sort';
  const sorted = sorting ? props.sorted : total;
  const title = sorting ? t('today.sort.title') : t('today.sort.done');
  const failed = sorting && props.failed;
  const subtitle = sorting
    ? failed
      ? t('today.sort.failed')
      : sorted === total
        ? t('today.sort.allSorted')
        : t('today.sort.hint')
    : SUMMARY_ORDER.filter((destination) => props.summary[destination] > 0)
        .map((destination) =>
          t(`today.sort.summary.${destination}`, { count: props.summary[destination] }),
        )
        .join(t('today.sort.summary.separator'));
  const share = total === 0 ? 0 : sorted / total;

  return (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADER_TOP_MAX_MULTIPLIER}
          numberOfLines={1}
          style={[typography.date, styles.date, { color: colors.ink }]}
        >
          {date}
        </Text>
        <IconButton
          icon="settings"
          accessibilityLabel={t('today.settings')}
          onPress={() => router.push('/settings')}
        />
      </View>
      <CardFaces
        back={
          props.phase === 'sorted' && props.washes.today > 0 ? (
            <WashesFace washes={props.washes} play={props.play} />
          ) : null
        }
        play={props.phase === 'sorted' && props.play}
      >
        <View style={styles.texts}>
          <Text
            maxFontSizeMultiplier={HEADER_TOP_MAX_MULTIPLIER}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[styles.title, { color: colors.ink }]}
          >
            {title}
          </Text>
          {subtitle === '' ? null : (
            <Text
              maxFontSizeMultiplier={HEADER_TOP_MAX_MULTIPLIER}
              // The failure message may wrap: the card holds the title and
              // two lines of it.
              numberOfLines={failed ? 2 : 1}
              adjustsFontSizeToFit
              style={[styles.subtitle, { color: failed ? colors.ink : colors.inkSecondary }]}
            >
              {subtitle}
            </Text>
          )}
        </View>
        {total > 0 ? (
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('today.sort.progress', { count: sorted, total })}
            style={styles.ring}
          >
            <Svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`}>
              <Circle
                cx={RING / 2}
                cy={RING / 2}
                r={RING_RADIUS}
                fill="none"
                stroke={colors.actionDisabled}
                strokeWidth={RING_STROKE}
              />
              <Circle
                cx={RING / 2}
                cy={RING / 2}
                r={RING_RADIUS}
                fill="none"
                stroke={colors.action}
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={[RING_LENGTH * share, RING_LENGTH]}
                transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
              />
            </Svg>
            <View style={styles.ringCentre}>
              {sorting ? (
                <Text allowFontScaling={false} style={[styles.ringText, { color: colors.ink }]}>
                  {t('today.sort.progressShort', { count: sorted, total })}
                </Text>
              ) : (
                <DoneCheck play={props.play} />
              )}
            </View>
          </View>
        ) : null}
      </CardFaces>
    </View>
  );
}

/**
 * The ring's check once sorted: it grows past its size and settles. Started
 * from an effect, as the rest of the end animation, so that all of it keeps
 * time even when the sort's writing holds the JS thread.
 */
function DoneCheck({ play }: { play: boolean }) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(play && !reducedMotion ? 0 : 1);
  useEffect(() => {
    if (!play || reducedMotion) return;
    const { check } = motion.sortEnd;
    scale.set(
      withDelay(
        check.delay,
        withSequence(
          withTiming(check.overshoot, { duration: check.duration * check.peak }),
          withTiming(1, { duration: check.duration * (1 - check.peak) }),
        ),
      ),
    );
    // Played once, when the card appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const look = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={look}>
      <Icon name="check" size={DONE_CHECK} color={colors.action} />
    </Animated.View>
  );
}

/**
 * The glass card, with a back once a piece was aired: at the end animation,
 * it flips onto it and stays there (AA2). One card turns, and its content
 * changes when it is edge-on: two faces turning apart would share a plane,
 * which iOS draws cut in halves. Only the face showing is drawn and read.
 */
function CardFaces({
  children,
  back,
  play,
}: {
  children: ReactNode;
  back: ReactNode | null;
  play: boolean;
}) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const turn = useSharedValue(back !== null && !play ? 1 : 0);
  const [backShown, setBackShown] = useState(back !== null && !play);
  useEffect(() => {
    if (back === null || !play) return undefined;
    const { flip } = motion.sortEnd;
    if (!reducedMotion) {
      turn.set(withDelay(flip.delay, withTiming(1, flip)));
    }
    // Only the screen readers switch faces here: setting `turn` would cut the
    // rotation short at its half.
    const timer = setTimeout(
      () => {
        if (reducedMotion) turn.set(1);
        setBackShown(true);
      },
      reducedMotion ? flip.delay : flip.delay + flip.duration / 2,
    );
    return () => clearTimeout(timer);
    // Played once, when the card appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The first half turns the front away, the second brings the back in from
  // the other edge, so that it never shows mirrored.
  const turning = useAnimatedStyle(() => {
    const angle = turn.get() < 0.5 ? turn.get() * 180 : (turn.get() - 1) * 180;
    return { transform: flipTransform(angle) };
  });
  const front = useAnimatedStyle(() => ({ opacity: turn.get() < 0.5 ? 1 : 0 }));
  const rear = useAnimatedStyle(() => ({ opacity: turn.get() < 0.5 ? 0 : 1 }));
  return (
    <Animated.View style={[styles.faces, turning]}>
      <Glass kind="surface" style={[styles.card, { borderColor: colors.glassEdge }]}>
        <Animated.View
          style={[styles.face, front]}
          accessibilityElementsHidden={backShown}
          importantForAccessibility={backShown ? 'no-hide-descendants' : 'auto'}
        >
          {children}
        </Animated.View>
        {back === null ? null : (
          <Animated.View
            style={[styles.face, styles.back, rear]}
            pointerEvents="none"
            accessibilityElementsHidden={!backShown}
            importantForAccessibility={backShown ? 'auto' : 'no-hide-descendants'}
          >
            {back}
          </Animated.View>
        )}
      </Glass>
    </Animated.View>
  );
}

/** « 1 lavage évité », and the month's counter moving on during the end animation. */
function WashesFace({ washes, play }: { washes: { today: number; month: number }; play: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [month, setMonth] = useState(play ? washes.month - washes.today : washes.month);
  useEffect(() => {
    if (!play) return undefined;
    const timer = setTimeout(() => setMonth(washes.month), motion.sortEnd.count);
    return () => clearTimeout(timer);
    // Played once, when the card appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <View style={[styles.leaf, { backgroundColor: colors.sortReporteBg }]}>
        <Icon name="leaf" size={LEAF} color={colors.sortReporte} />
      </View>
      <View style={styles.texts}>
        <Text
          maxFontSizeMultiplier={HEADER_TOP_MAX_MULTIPLIER}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.title, { color: colors.ink }]}
        >
          {t('today.sort.washes', { count: washes.today })}
        </Text>
        <Text
          maxFontSizeMultiplier={HEADER_TOP_MAX_MULTIPLIER}
          numberOfLines={1}
          style={[styles.subtitle, { color: colors.inkSecondary }]}
        >
          <Text style={styles.count}>{month}</Text> {t('today.sort.sinceMonthStart')}
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.space8 },
  topRow: { height: TOP_ROW, flexDirection: 'row', alignItems: 'center', gap: spacing.space8 },
  date: { flex: 1, minWidth: 0 },
  faces: { height: CARD_HEIGHT },
  // A face's content, laid on the card.
  face: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    paddingLeft: 18,
    paddingRight: spacing.space14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  back: { paddingRight: 18, gap: spacing.space14 },
  leaf: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  card: {
    height: CARD_HEIGHT,
    borderRadius: radius.radiusCard,
    borderWidth: 1,
  },
  texts: { flex: 1, minWidth: 0, gap: 5 },
  title: {
    fontFamily: fontFamilies.display,
    fontSize: 21,
    lineHeight: 23,
    fontWeight: '600',
    letterSpacing: -0.21,
  },
  subtitle: { fontFamily: fontFamilies.text, fontSize: 13, lineHeight: 16 },
  ring: { width: RING, height: RING },
  ringCentre: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: {
    fontFamily: fontFamilies.display,
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
