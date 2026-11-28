import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { SortDestination } from '../../domain/lifecycle';
import { motion } from '../../ui/motion';
import { useTheme } from '../../ui/theme';
import { size, spacing } from '../../ui/tokens';
import { OutfitPiece } from './OutfitPiece';
import { SortIcon } from './SortIcon';
import type { PlacedPiece } from './TodayOutfit';

// The choice's icon, against the piece's right shoulder as during the sort.
const ICON_RIGHT = 1;
const ICON_TOP = spacing.space6;
// The glow around an aired piece's icon (AA2: 0 → 10 → 16 pt, fading).
const GLOW_SPREAD = 16;
const GLOW_OPACITY = 0.25;

/** A piece leaving at the end of the evening sort, in screen points. */
export interface Flight extends PlacedPiece {
  // Null: no icon. Not worn (left unsorted), it goes back to its place; or
  // a piece leaving the outfit through the day fan.
  choice: SortDestination | null;
  // The centre of the tab icon it flies to.
  target: { x: number; y: number };
  // When it leaves, from the moment the sort is written (ms).
  delay: number;
}

/**
 * The end of the evening sort (design spec 04, AA2): the outfit's icons fade,
 * and each piece swells a little, then flies to its tab and shrinks into it.
 * Decorative: « Tenue rangée » is announced.
 */
export function SortFlights({ flights }: { flights: readonly Flight[] }) {
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {flights.map((flight) => (
        <FlyingPiece key={flight.piece.id} flight={flight} />
      ))}
    </View>
  );
}

function FlyingPiece({ flight }: { flight: Flight }) {
  const { colors } = useTheme();
  const { flight: timing, iconsOut, glow } = motion.sortEnd;
  const travel = useSharedValue(0);
  const swell = useSharedValue(1);
  const shown = useSharedValue(1);
  const icon = useSharedValue(1);
  const halo = useSharedValue(0);

  useEffect(() => {
    const { grow, fly, fadeOut } = timing;
    icon.set(withDelay(iconsOut.delay, withTiming(0, iconsOut)));
    if (flight.choice === 'airing') {
      halo.set(withDelay(glow.delay, withTiming(1, { duration: glow.duration })));
    }
    swell.set(
      withDelay(
        flight.delay,
        withSequence(
          withTiming(grow.scale, { duration: grow.duration }),
          withTiming(fly.scale, { duration: fly.duration, easing: fly.easing }),
        ),
      ),
    );
    travel.set(
      withDelay(
        flight.delay + grow.duration,
        withTiming(1, { duration: fly.duration, easing: fly.easing }),
      ),
    );
    shown.set(
      withDelay(flight.delay + grow.duration + fly.duration, withTiming(0, { duration: fadeOut })),
    );
    // Played once, when the sort is written.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const centre = { x: flight.left + flight.width / 2, y: flight.top + flight.height / 2 };
  const dx = flight.target.x - centre.x;
  const dy = flight.target.y - centre.y;
  const look = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [
      { translateX: dx * travel.get() },
      { translateY: dy * travel.get() },
      { scale: swell.get() },
    ],
  }));
  const iconLook = useAnimatedStyle(() => ({ opacity: icon.get() }));
  const haloLook = useAnimatedStyle(() => {
    const progress = halo.get();
    return {
      opacity: progress === 0 || progress === 1 ? 0 : GLOW_OPACITY * (1 - progress),
      transform: [{ scale: 1 + (2 * GLOW_SPREAD * progress) / size.sizeBadge }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.piece,
        { left: flight.left, top: flight.top, width: flight.width, height: flight.height },
        look,
      ]}
    >
      <OutfitPiece
        piece={flight.piece}
        frame={flight.width}
        height={flight.height}
        alignTop={flight.alignTop}
        sorting
      />
      {flight.choice === null ? null : (
        <Animated.View
          style={[
            styles.icon,
            { left: flight.width + ICON_RIGHT - size.sizeBadge, top: ICON_TOP },
            iconLook,
          ]}
        >
          {flight.choice === 'airing' ? (
            <Animated.View
              style={[styles.halo, { backgroundColor: colors.sortReporte }, haloLook]}
            />
          ) : null}
          <SortIcon choice={flight.choice} still />
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute' },
  icon: { position: 'absolute', width: size.sizeBadge, height: size.sizeBadge },
  // Unseen until its animated style applies: a frame of the solid disc would
  // flash behind the icon.
  halo: {
    opacity: 0,
    position: 'absolute',
    width: size.sizeBadge,
    height: size.sizeBadge,
    borderRadius: size.sizeBadge / 2,
  },
});
