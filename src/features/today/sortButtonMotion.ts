import { useEffect, useRef } from 'react';
import {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '../../ui/motion';
import { size } from '../../ui/tokens';

const RING_SCALE = 1.9;
const RING_OPACITY = 0.55;
// How far the blow may squeeze or stretch the button's height.
const SQUEEZE: [number, number] = [0.85, 1.15];

// Runs `play` each time `key` takes a new value, not on the first render.
function useOnNewKey(key: number, play: () => void) {
  const last = useRef(key);
  useEffect(() => {
    if (last.current === key) return;
    last.current = key;
    play();
    // `play` belongs to the render that changed the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/**
 * « Ranger le reste » dashing into « Terminer le tri »: it slides `right` pt
 * at once and melts away on arrival.
 */
export function useDash(key: number, right: number, reducedMotion: boolean) {
  const dashed = useSharedValue(0);
  const shown = useSharedValue(1);
  useOnNewKey(key, () => {
    if (reducedMotion) return;
    const { merge } = motion.sort;
    dashed.set(withTiming(1, merge));
    shown.set(
      withDelay(merge.fadeDelay, withTiming(0, { duration: merge.duration - merge.fadeDelay })),
    );
  });
  return useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateX: right * dashed.get() }, { scale: 1 - 0.15 * dashed.get() }],
  }));
}

/**
 * « Terminer le tri » taking the blow: pushed in from the left, its edges
 * spring back like the tab bar's bubble, then it reacts as « Je porte cette
 * tenue » does on validation (release bounce, ring, dots).
 */
export function useImpact(key: number, reducedMotion: boolean) {
  // How far each edge is pushed right, in points.
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  const scale = useSharedValue(1);
  // 0 → 1: the ring leaving, the dots thrown; 1 at rest (gone).
  const ring = useSharedValue(1);
  const burst = useSharedValue(1);

  useOnNewKey(key, () => {
    if (reducedMotion) return;
    const { impact, impactSettle } = motion.sort;
    const { bubbleBack, bubbleFront } = motion.tabs;
    const { release } = motion.validation;
    const push = { duration: impact.duration };
    left.set(withSequence(withTiming(impact.left, push), withSpring(0, bubbleBack)));
    right.set(withSequence(withTiming(impact.right, push), withSpring(0, bubbleFront)));
    const reaction = impact.duration + impactSettle;
    const peak = release.duration * release.peak;
    scale.set(
      withDelay(
        reaction,
        withSequence(
          withTiming(1.18, { duration: peak }),
          withTiming(1, { duration: release.duration - peak }),
        ),
      ),
    );
    ring.set(
      withDelay(
        reaction,
        withSequence(withTiming(0, { duration: 0 }), withTiming(1, motion.validation.ring)),
      ),
    );
    burst.set(
      withDelay(
        reaction,
        withSequence(
          withTiming(0, { duration: 0 }),
          withTiming(1, { duration: motion.validation.burst.duration }),
        ),
      ),
    );
  });

  const shape = useAnimatedStyle(() => {
    const width = size.sizeCta - left.get() + right.get();
    const stretch = width / size.sizeCta;
    const squeeze = Math.min(SQUEEZE[1], Math.max(SQUEEZE[0], 1 / stretch));
    return {
      transform: [
        { translateX: (left.get() + right.get()) / 2 },
        { scaleX: stretch * scale.get() },
        { scaleY: squeeze * scale.get() },
      ],
    };
  });
  const ringLook = useAnimatedStyle(() => ({
    opacity: ring.get() < 1 ? RING_OPACITY * (1 - ring.get()) : 0,
    transform: [{ scale: 1 + (RING_SCALE - 1) * ring.get() }],
  }));
  return { shape, ringLook, burst };
}

/** How long the blow and the reaction take, from the arrival (ms). */
export const IMPACT_TOTAL =
  motion.sort.impact.duration + motion.sort.impactSettle + motion.validation.ring.duration;
