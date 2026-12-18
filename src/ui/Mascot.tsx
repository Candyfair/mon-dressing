import { Fit, RiveView, useRive, useRiveFile, type RiveError } from '@rive-app/react-native';
import { useEffect } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import mascotFile from '../../assets/mascot/mascot.riv';
import { size } from './tokens';

// The Rive frame is the PNG frame's width, twice as tall (SPEC §9.9).
// tokens.json only has the width until the Rive frog replaces the PNGs.
const FRAME_HEIGHT = size.mascot * 2;

// Names set in the Rive editor (assets/mascot/mascot.riv).
const ARTBOARD = 'Frog';
const STATE_MACHINE = 'Mascot';

interface MascotProps {
  /** The frog's accessible name; without one, the frog is decorative. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * The animated weather mascot (SPEC §9.9): breathing, blinking and head
 * tilts, played by the Rive state machine. With reduced motion the frog
 * stays still: the view plays until it is ready, then pauses, because a view
 * that never plays draws nothing on Android. The frame keeps its size while
 * the file loads, so nothing around it moves.
 */
export function Mascot({ accessibilityLabel, style }: MascotProps) {
  const reducedMotion = useReducedMotion();
  const { riveFile, error } = useRiveFile(mascotFile);
  // Set once the view is ready, so its first frame is drawn before a pause.
  const { riveViewRef, setHybridRef } = useRive();

  useEffect(() => {
    if (error) reportError(error);
  }, [error]);

  return (
    <View
      accessible={accessibilityLabel !== undefined}
      accessibilityRole={accessibilityLabel === undefined ? undefined : 'image'}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel === undefined ? 'no-hide-descendants' : 'yes'}
      style={[styles.frame, style]}
    >
      {riveFile ? (
        <RiveView
          file={riveFile}
          artboardName={ARTBOARD}
          stateMachineName={STATE_MACHINE}
          fit={Fit.Contain}
          hybridRef={setHybridRef}
          autoPlay
          paused={reducedMotion && riveViewRef != null}
          onError={reportError}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </View>
  );
}

// A file that fails to load, or a wrong artboard or state machine name, only
// shows in development: in production the frame stays empty rather than
// breaking the screen.
function reportError(error: RiveError | Error) {
  if (__DEV__) console.warn(`Mascot: ${error.message}`);
}

const styles = StyleSheet.create({
  frame: { width: size.mascot, height: FRAME_HEIGHT },
});
