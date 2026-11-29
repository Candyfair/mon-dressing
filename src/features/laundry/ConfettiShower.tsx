import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '../../ui/motion';
import { seededRandom } from '../../ui/seededRandom';
import { useTheme } from '../../ui/theme';

// Drawn once from a fixed seed, so the shower looks the same every time.
// Speeds are for a 375 pt wide screen, scaled to the real one.
const PIECES = (() => {
  const random = seededRandom(29);
  return Array.from({ length: motion.laundry.shower.count }, (_, index) => {
    const round = index % 4 === 3;
    const width = round ? 8 : 7 + random() * 3;
    return {
      angle: random() * Math.PI * 2,
      speed: 300 + random() * 800,
      // Air holds them back (per second)...
      drag: 2.6 + random() * 0.9,
      // ...and they settle on their own slow fall.
      fall: 140 + random() * 120,
      sway: { size: 8 + random() * 14, rate: 0.6 + random() * 0.7, phase: random() * 6.28 },
      spin: (random() < 0.5 ? -1 : 1) * (180 + random() * 360),
      turn: random() * 360,
      flip: { rate: 1 + random() * 1.5, phase: random() * 6.28 },
      width,
      height: round ? 8 : 12 + random() * 5,
      round,
      colour: (index % 4) as 0 | 1 | 2 | 3,
    };
  });
})();

type Piece = (typeof PIECES)[number];

/**
 * « Tout ranger ? » confirmed (Candice, 29/11/2026): confetti burst from the
 * top of the screen, then fall slowly over it while what is left fades in.
 * Decorative; none with reduced motion.
 *
 * Mounted with the screen and hidden at rest: creating its pieces takes a
 * moment on a modest phone, so each new `play` only restarts the time.
 */
export function ConfettiShower({ top, play }: { top: number; play: number | null }) {
  const reducedMotion = useReducedMotion();
  if (reducedMotion) return null;
  return <Shower top={top} play={play} />;
}

function Shower({ top, play }: { top: number; play: number | null }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const palette = [
    colors.celebration1,
    colors.celebration2,
    colors.celebration3,
    colors.celebration4,
  ] as const;
  // 0 → 1, linear: the time of the shower; 1 at rest (faded out).
  const progress = useSharedValue(1);
  useEffect(() => {
    if (play === null) return;
    progress.set(0);
    progress.set(
      withTiming(1, { duration: motion.laundry.shower.duration, easing: Easing.linear }),
    );
  }, [play, progress]);
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {PIECES.map((piece, index) => (
        <Confetto
          key={index}
          piece={piece}
          origin={{ x: width / 2, y: top }}
          scale={width / 375}
          colour={palette[piece.colour]}
          progress={progress}
        />
      ))}
    </View>
  );
}

function Confetto({
  piece,
  origin,
  scale,
  colour,
  progress,
}: {
  piece: Piece;
  origin: { x: number; y: number };
  scale: number;
  colour: string;
  progress: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const time = progress.get();
    const seconds = (time * motion.laundry.shower.duration) / 1000;
    // Thrown out, slowed by the air: the burst's share of the way...
    const slowed = (1 - Math.exp(-piece.drag * seconds)) / piece.drag;
    const speed = piece.speed * scale;
    // ...then gravity balanced by the air, at the piece's falling speed.
    const x =
      Math.cos(piece.angle) * speed * slowed +
      piece.sway.size * Math.sin(piece.sway.rate * 6.28 * seconds + piece.sway.phase);
    const y = piece.fall * seconds + (Math.sin(piece.angle) * speed - piece.fall) * slowed;
    const { fadeFrom } = motion.laundry.shower;
    return {
      opacity: time < fadeFrom ? 1 : Math.max(0, (1 - time) / (1 - fadeFrom)),
      transform: [
        { translateX: origin.x + x },
        { translateY: origin.y + y },
        { rotate: `${piece.turn + piece.spin * seconds}deg` },
        { scaleY: Math.cos(piece.flip.rate * 6.28 * seconds + piece.flip.phase) },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: piece.width,
          height: piece.height,
          marginLeft: -piece.width / 2,
          marginTop: -piece.height / 2,
          borderRadius: piece.round ? piece.width / 2 : 1.5,
          backgroundColor: colour,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', left: 0, top: 0 },
});
