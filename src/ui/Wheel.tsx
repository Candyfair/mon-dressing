import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { loopIndex } from './loopIndex';
import { motion } from './motion';
import { useTheme } from './theme';
import { fontFamilies, radius } from './tokens';
import { wheelOffset, wheelTarget } from './wheelMath';

const ITEM = 44;
// Items drawn above and below the centre.
const SIDE = 2;
const HEIGHT = ITEM * (SIDE * 2 + 1);
const WIDTH = 72;

interface WheelProps {
  // Hours or minutes, already formatted (« 07 », « 30 »).
  labels: readonly string[];
  index: number;
  onIndexChange: (index: number) => void;
  // « Heures », « Minutes ».
  accessibilityLabel: string;
}

/**
 * A vertical wheel that loops (SPEC §9.1: swipe = choose, every carousel
 * loops), for the settings times. A flick spins it on. For screen readers,
 * an adjustable: swipe up or down moves by one item.
 */
export function Wheel({ labels, index, onIndexChange, accessibilityLabel }: WheelProps) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const count = labels.length;
  const position = useSharedValue(index);
  const start = useSharedValue(index);

  // Where the wheel is going (unwrapped): its own animation runs on to it.
  const goal = useSharedValue(index);

  // Follow a value set from outside only: the one the wheel reported itself
  // is already its goal, and re-seating it would cut a flick short.
  useEffect(() => {
    if (loopIndex(goal.get(), count) !== index) {
      cancelAnimation(position);
      position.set(index);
      goal.set(index);
    }
  }, [index, count, position, goal]);

  const settle = (target: number) => onIndexChange(loopIndex(target, count));
  const pan = Gesture.Pan()
    .onStart(() => {
      cancelAnimation(position);
      goal.set(Math.round(position.get()));
      start.set(position.get());
    })
    .onUpdate((event) => {
      position.set(start.get() - event.translationY / ITEM);
    })
    .onEnd((event) => {
      const target = wheelTarget(start.get(), event.translationY, event.velocityY, ITEM);
      const travel = Math.abs(target - position.get());
      goal.set(target);
      position.set(
        reducedMotion
          ? target
          : withTiming(target, {
              duration: Math.min(600, 180 + travel * 40),
              easing: motion.sheet.settle.easing,
            }),
      );
      scheduleOnRN(settle, target);
    })
    .onFinalize((_event, success) => {
      // A cancelled drag rests on the nearest item, not between two.
      if (success) return;
      const target = Math.round(position.get());
      goal.set(target);
      position.set(reducedMotion ? target : withTiming(target, motion.sheet.settle));
      scheduleOnRN(settle, target);
    });

  const move = (step: 1 | -1) => {
    const target = Math.round(position.get()) + step;
    goal.set(target);
    position.set(reducedMotion ? target : withTiming(target, motion.sheet.settle));
    settle(target);
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: labels[loopIndex(index, count)] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) =>
        move(nativeEvent.actionName === 'increment' ? 1 : -1)
      }
    >
      <GestureDetector gesture={pan}>
        <View style={styles.wheel}>
          <View
            style={[
              styles.band,
              { backgroundColor: colors.controlFill, borderColor: colors.divider },
            ]}
          />
          {labels.map((label, itemIndex) => (
            <WheelItem
              key={label}
              label={label}
              index={itemIndex}
              count={count}
              position={position}
              color={colors.ink}
            />
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}

interface WheelItemProps {
  label: string;
  index: number;
  count: number;
  position: SharedValue<number>;
  color: string;
}

function WheelItem({ label, index, count, position, color }: WheelItemProps) {
  const style = useAnimatedStyle(() => {
    const offset = wheelOffset(index, position.get(), count);
    const distance = Math.abs(offset);
    return {
      opacity: distance > SIDE + 0.5 ? 0 : 1 - distance * 0.3,
      transform: [{ translateY: offset * ITEM }, { scale: 1 - Math.min(distance, SIDE) * 0.08 }],
    };
  });
  return (
    <Animated.View style={[styles.item, style]}>
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wheel: { width: WIDTH, height: HEIGHT, overflow: 'hidden' },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ITEM * SIDE,
    height: ITEM,
    borderRadius: radius.radiusTypeTile,
    borderWidth: 1,
  },
  item: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ITEM * SIDE,
    height: ITEM,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 22,
    fontVariant: ['tabular-nums'],
  },
});
