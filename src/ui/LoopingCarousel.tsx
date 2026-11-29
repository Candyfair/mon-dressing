import { type ReactNode, type Ref, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type AccessibilityActionEvent,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { FocusTarget } from './accessibilityFocus';
import { loopIndex, rubberBand, swipeStep } from './loopIndex';
import { motion } from './motion';

// Horizontal travel before the carousel takes the gesture, and vertical travel
// that hands it over (to a scroll view, a sheet): a row only catches its own
// horizontal swipe.
const ACTIVE_OFFSET_X = 12;
const FAIL_OFFSET_Y = 12;

interface LoopingCarouselProps<T> {
  items: readonly T[];
  // Index of the current piece in `items`; the carousel reports changes and
  // follows the value it is given.
  index: number;
  onIndexChange: (index: number) => void;
  renderItem: (item: T) => ReactNode;
  // Distance between the centres of two pieces.
  step: number;
  height: number;
  // Neighbours at rest: 0 hides them (Today's rows), and they show only while
  // dragging; above 0 they stay visible, faded (sheet, Wardrobe).
  neighbourOpacity?: number;
  // Neighbour size relative to the current piece.
  neighbourScale?: number;
  // Neighbours shrink towards the bottom of the row: pieces stand on a common
  // floor line (the Wardrobe's shelf). Centred otherwise.
  onFloor?: boolean;
  // Fades a piece as it leaves the centre (two-column lane, no hard cut).
  edgeFade?: boolean;
  // Unwrapped position of the carousel, for what follows the swipe elsewhere
  // on the screen. Starts at `index`.
  position?: SharedValue<number>;
  // Drag started or ended, to fade out "Ajouter une couche" meanwhile.
  onSwipeActiveChange?: (active: boolean) => void;
  // From the drag's start until the pieces rest and `index` follows: the
  // current piece is not settled yet (no radial menu on it meanwhile).
  onMovingChange?: (moving: boolean) => void;
  // Tap: see the piece large / open it.
  onPress?: () => void;
  // No swiping and no next / previous actions (Today's validated outfit).
  locked?: boolean;
  // The carousel is one accessible element named after its current piece;
  // swiping is exposed as "Pièce suivante" / "Pièce précédente" actions.
  accessibilityLabel: string;
  // More actions on the current piece (those of its radial menu).
  extraActions?: readonly { name: string; label: string }[];
  onExtraAction?: (name: string) => void;
  style?: StyleProp<ViewStyle>;
  // The accessible view, to give it the focus back (after a sheet).
  ref?: Ref<FocusTarget>;
}

/**
 * Shared looping carousel (SPEC §9.1, design-system SwapCarousel): every
 * carousel loops in both directions, a single piece bounces back, the other
 * proposals fade out on release. Reduced motion: no slide, a short
 * cross-fade, also when the current piece is replaced from outside. Only the
 * current piece and two neighbours on each side are rendered.
 */
export function LoopingCarousel<T>({
  items,
  index,
  onIndexChange,
  renderItem,
  step,
  height,
  neighbourOpacity = 0,
  neighbourScale = 1,
  onFloor = false,
  edgeFade = false,
  position: sharedPosition,
  onSwipeActiveChange,
  onMovingChange,
  onPress,
  locked = false,
  accessibilityLabel,
  extraActions = [],
  onExtraAction,
  style,
  ref,
}: LoopingCarouselProps<T>) {
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const count = items.length;

  // Absolute (unwrapped) index of the current piece: slots keep their key
  // while the carousel goes round, so nothing jumps when it settles.
  const [base, setBase] = useState(index);
  // Where an outside change sends the pieces, as a new object each time.
  const [placement, setPlacement] = useState({ to: index });
  const ownPosition = useSharedValue(index);
  const position = sharedPosition ?? ownPosition;
  const dragStart = useSharedValue(index);
  // 1 while dragging: shows the hidden neighbours.
  const revealed = useSharedValue(0);
  // Reduced motion cross-fade of the current piece.
  const fade = useSharedValue(1);
  // Reduced motion: the piece a running cross-fade is going to.
  const crossFadeTarget = useSharedValue<number | null>(null);

  // The piece shown at rest: when it changes without a gesture (it left the
  // row), reduced motion fades the new one in (SPEC §9.3). Read at the index
  // asked for: a piece that only moved within the list is not replaced.
  const wrappedIndex = loopIndex(index, count);
  const current = items[wrappedIndex];
  const [shown, setShown] = useState(current);
  // How many times it was replaced so.
  const [replaced, setReplaced] = useState(0);
  if (!Object.is(shown, current)) {
    setShown(current);
    setReplaced((times) => times + 1);
  }

  const commit = (target: number) => {
    // A swipe or an action: no second fade.
    setShown(items[loopIndex(target, count)]);
    setBase(target);
    onIndexChange(loopIndex(target, count));
  };
  const moving = (value: boolean) => onMovingChange?.(value);
  // The pieces rest on `target`: it becomes the current one.
  const settle = (target: number) => {
    commit(target);
    moving(false);
  };

  // Follow an index set from outside (accessibility action, new suggestion).
  if (loopIndex(base, count) !== wrappedIndex) {
    setBase(wrappedIndex);
    setPlacement({ to: wrappedIndex });
  }
  // ...and move the pieces there, unless they already are.
  useEffect(() => {
    if (Math.round(position.get()) !== placement.to) {
      position.set(placement.to);
    }
    // A drag under way continues from there.
    dragStart.set(placement.to);
  }, [placement, position, dragStart]);

  useEffect(() => {
    if (replaced === 0 || !reducedMotion) return;
    fade.set(0);
    fade.set(withTiming(1, motion.carousel.crossFade));
  }, [replaced, reducedMotion, fade]);

  const swipeActive = (active: boolean) => onSwipeActiveChange?.(active);

  const pan = Gesture.Pan()
    .enabled(!locked)
    .activeOffsetX([-ACTIVE_OFFSET_X, ACTIVE_OFFSET_X])
    .failOffsetY([-FAIL_OFFSET_Y, FAIL_OFFSET_Y])
    .onStart(() => {
      const crossFading = crossFadeTarget.get();
      if (crossFading !== null) {
        cancelAnimation(fade);
        crossFadeTarget.set(null);
        position.set(crossFading);
        fade.set(withTiming(1, motion.carousel.crossFade));
      }
      cancelAnimation(position);
      const start = Math.round(position.get());
      position.set(start);
      dragStart.set(start);
      // A drag that interrupts a settle keeps the piece it arrived at.
      if (start !== base) scheduleOnRN(commit, start);
      if (!reducedMotion) {
        revealed.set(withTiming(1, motion.carousel.neighbourFadeIn));
      }
      scheduleOnRN(swipeActive, true);
      scheduleOnRN(moving, true);
    })
    .onUpdate((event) => {
      if (reducedMotion) return;
      const offset = count > 1 ? event.translationX : rubberBand(event.translationX, step);
      position.set(dragStart.get() - offset / step);
    })
    .onEnd((event) => {
      const moveBy = swipeStep({
        translation: event.translationX,
        velocity: event.velocityX,
        step,
        count,
      });
      const target = dragStart.get() + moveBy;
      revealed.set(withTiming(0, motion.carousel.neighbourFadeOut));
      scheduleOnRN(swipeActive, false);

      if (moveBy === 0) {
        position.set(
          // Cancelled or not, the pieces stop: a new drag says it moves again.
          withSpring(target, motion.carousel.bounce, () => {
            scheduleOnRN(moving, false);
          }),
        );
        return;
      }
      if (reducedMotion) {
        crossFadeTarget.set(target);
        fade.set(
          withTiming(0, motion.carousel.crossFade, (finished) => {
            if (!finished) {
              // Cut short (the piece replaced from outside): the swipe's
              // target is dropped, not reached by the next drag.
              crossFadeTarget.set(null);
              scheduleOnRN(moving, false);
              return;
            }
            crossFadeTarget.set(null);
            position.set(target);
            scheduleOnRN(settle, target);
            fade.set(withTiming(1, motion.carousel.crossFade));
          }),
        );
        return;
      }
      position.set(
        withTiming(target, motion.carousel.settle, (finished) => {
          // Cut short by a drag or an outside change: no longer moving.
          if (finished) scheduleOnRN(settle, target);
          else scheduleOnRN(moving, false);
        }),
      );
    });

  const tap = Gesture.Tap()
    .enabled(onPress !== undefined)
    .onEnd((_event, success) => {
      if (success && onPress) scheduleOnRN(onPress);
    });

  const gesture = Gesture.Exclusive(pan, tap);

  const moveTo = (moveBy: -1 | 1) => {
    if (locked || count <= 1) return;
    const target = base + moveBy;
    position.set(target);
    commit(target);
  };

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    switch (event.nativeEvent.actionName) {
      case 'next':
      case 'increment':
        moveTo(1);
        break;
      case 'previous':
      case 'decrement':
        moveTo(-1);
        break;
      case 'activate':
        onPress?.();
        break;
      default:
        onExtraAction?.(event.nativeEvent.actionName);
    }
  };

  const offsets = count > 1 ? [-2, -1, 0, 1, 2] : count === 1 ? [0] : [];

  return (
    <GestureDetector gesture={gesture}>
      <View
        ref={ref}
        accessible
        accessibilityRole={onPress ? 'button' : locked ? undefined : 'adjustable'}
        accessibilityLabel={accessibilityLabel}
        accessibilityActions={[
          ...(locked
            ? []
            : [
                { name: 'next', label: t('carousel.next') },
                { name: 'previous', label: t('carousel.previous') },
              ]),
          ...(onPress
            ? [{ name: 'activate' }]
            : locked
              ? []
              : [{ name: 'increment' }, { name: 'decrement' }]),
          ...extraActions,
        ]}
        onAccessibilityAction={onAccessibilityAction}
        style={[styles.row, { height }, style]}
      >
        {offsets.map((offset) => {
          const absolute = base + offset;
          const item = items[loopIndex(absolute, count)];
          return item === undefined ? null : (
            <CarouselSlot
              key={absolute}
              absolute={absolute}
              position={position}
              revealed={revealed}
              fade={fade}
              step={step}
              neighbourOpacity={neighbourOpacity}
              neighbourScale={neighbourScale}
              onFloor={onFloor}
              edgeFade={edgeFade}
            >
              {renderItem(item)}
            </CarouselSlot>
          );
        })}
      </View>
    </GestureDetector>
  );
}

interface CarouselSlotProps {
  absolute: number;
  position: SharedValue<number>;
  revealed: SharedValue<number>;
  fade: SharedValue<number>;
  step: number;
  neighbourOpacity: number;
  neighbourScale: number;
  onFloor: boolean;
  edgeFade: boolean;
  children: ReactNode;
}

function CarouselSlot({
  absolute,
  position,
  revealed,
  fade,
  step,
  neighbourOpacity,
  neighbourScale,
  onFloor,
  edgeFade,
  children,
}: CarouselSlotProps) {
  const animated = useAnimatedStyle(() => {
    const distance = absolute - position.get();
    // 1 for the current piece, 0 from one step away.
    const centred = Math.max(0, 1 - Math.abs(distance));
    const restNeighbour = neighbourOpacity > 0 ? neighbourOpacity : revealed.get();
    let opacity = centred * fade.get() + (1 - centred) * restNeighbour;
    if (edgeFade) {
      opacity *= centred;
    }
    return {
      opacity,
      transform: [
        { translateX: distance * step },
        { scale: neighbourScale + (1 - neighbourScale) * centred },
      ],
    };
  });

  return (
    <Animated.View
      style={[styles.slot, onFloor && styles.onFloor, animated]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { width: '100%' },
  slot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onFloor: { justifyContent: 'flex-end', transformOrigin: 'bottom' },
});
