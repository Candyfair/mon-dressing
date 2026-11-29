import { type ReactNode, type Ref, useState } from 'react';
import { type AccessibilityActionEvent, type StyleProp, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { FocusTarget } from './accessibilityFocus';
import { motion } from './motion';
import { type RadialLayout, radialItemAt, radialLayout, type RadialPoint } from './radialLayout';
import { type RadialAction, type RadialRecommendation, useRadialMenu } from './radialMenuContext';

interface RadialMenuTargetProps {
  actions: readonly RadialAction[];
  recommendation?: RadialRecommendation;
  onSelect: (actionId: string) => void;
  // Names the target and carries the actions. Left out around a carousel,
  // which is already an accessible element and takes the actions itself.
  accessibilityLabel?: string;
  // What rises above the scrim, centred on the target. Defaults to `children`;
  // needed around a carousel, whose touchable area is the whole row.
  piece?: ReactNode;
  style?: StyleProp<ViewStyle>;
  // False while the piece is not settled (its carousel still moving).
  enabled?: boolean;
  // How long the piece is held before the fan opens, in ms.
  longPress?: number;
  // A tap, e.g. to open the piece's sheet (the Wardrobe grid).
  onPress?: () => void;
  // The accessible view, to give it the focus back (after a sheet).
  ref?: Ref<FocusTarget>;
  children: ReactNode;
}

/** The radial menu's options, as accessibility actions. */
export function radialAccessibilityActions(actions: readonly RadialAction[]) {
  return actions.map(({ id, label, accessibilityLabel }) => ({
    name: id,
    label: accessibilityLabel ?? label,
  }));
}

/**
 * A piece that opens the radial menu: long press, slide to a disc, release.
 * Moving before the long press leaves the touch to the carousel or the scroll
 * around it. The same actions are offered as accessibility actions.
 */
export function RadialMenuTarget({
  actions,
  recommendation,
  onSelect,
  accessibilityLabel,
  children,
  piece = children,
  style,
  enabled = true,
  longPress = motion.radial.longPress,
  onPress,
  ref,
}: RadialMenuTargetProps) {
  const { bounds, hovered, finger, show, hide } = useRadialMenu();
  const [pieceSize, setPieceSize] = useState({ width: 0, height: 0 });
  const discs = useSharedValue<RadialPoint[]>([]);
  const isOpen = useSharedValue(false);
  const count = actions.length;

  const open = (anchor: RadialPoint, left: number, top: number, layout: RadialLayout) => {
    show({
      actions,
      recommendation,
      anchor,
      layout,
      piece,
      pieceFrame: { left, top, ...pieceSize },
    });
  };
  const choose = (index: number) => {
    const action = actions[index];
    if (action) onSelect(action.id);
  };

  const hold = Gesture.Pan()
    .enabled(enabled)
    .activateAfterLongPress(longPress)
    .maxPointers(1)
    .onStart((event) => {
      const anchor = { x: event.absoluteX, y: event.absoluteY };
      const layout = radialLayout(anchor, count, bounds);
      discs.set(layout.discs);
      isOpen.set(true);
      finger.set(anchor);
      hovered.set(-1);
      // The touch gives the piece's place in the coordinates of the overlay.
      scheduleOnRN(open, anchor, anchor.x - event.x, anchor.y - event.y, layout);
    })
    .onUpdate((event) => {
      const point = { x: event.absoluteX, y: event.absoluteY };
      finger.set(point);
      const item = radialItemAt(discs.get(), point);
      if (item !== hovered.get()) hovered.set(item);
    })
    .onEnd((_event, success) => {
      const item = hovered.get();
      if (success && item >= 0) scheduleOnRN(choose, item);
    })
    .onFinalize(() => {
      if (!isOpen.get()) return;
      isOpen.set(false);
      hovered.set(-1);
      scheduleOnRN(hide);
    });

  // Released before the long press: a tap.
  const tap = Gesture.Tap()
    .enabled(onPress !== undefined)
    .onEnd((_event, success) => {
      if (success && onPress) scheduleOnRN(onPress);
    });

  const gesture = Gesture.Exclusive(hold, tap);

  return (
    <GestureDetector gesture={gesture}>
      <View
        ref={ref}
        collapsable={false}
        {...(accessibilityLabel === undefined
          ? {}
          : {
              accessible: true,
              accessibilityRole: onPress ? 'button' : undefined,
              accessibilityLabel,
              accessibilityActions: [
                ...(onPress ? [{ name: 'activate' }] : []),
                ...radialAccessibilityActions(actions),
              ],
              onAccessibilityAction: (event: AccessibilityActionEvent) => {
                if (event.nativeEvent.actionName === 'activate') onPress?.();
                else onSelect(event.nativeEvent.actionName);
              },
            })}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setPieceSize({ width, height });
        }}
        style={style}
      >
        {children}
      </View>
    </GestureDetector>
  );
}
