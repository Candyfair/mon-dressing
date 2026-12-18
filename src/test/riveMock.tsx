// A stand-in for the Rive runtime in Jest: its Nitro native module does not
// load under jest-expo. RiveView renders a plain View carrying its props, so
// a test can read how it is played; the animation itself is checked on device.
//
// Usage, at the top of a test file:
//   jest.mock('@rive-app/react-native', () => jest.requireActual('../test/riveMock').rive);

import { View, type ViewProps } from 'react-native';

// What a test can set for the code under test.
export const riveControls = {
  // False: the file is still loading.
  loaded: true,
  // True: the file failed to load (useRiveFile returns its error).
  failed: false,
  // False: the view is not ready yet (useRive has no view ref).
  viewReady: true,
};

const riveFile = { name: 'mock-rive-file' };
const loadError = new Error('mock load error');

export const rive = {
  __esModule: true,
  Fit: { Contain: 'contain', Cover: 'cover', Fill: 'fill', Layout: 'layout' },
  useRiveFile: () => {
    if (riveControls.failed) return { riveFile: null, isLoading: false, error: loadError };
    return riveControls.loaded
      ? { riveFile, isLoading: false, error: null }
      : { riveFile: undefined, isLoading: true, error: null };
  },
  useRive: () => ({
    riveRef: { current: null },
    riveViewRef: riveControls.viewReady ? {} : undefined,
    setHybridRef: { f: () => undefined },
  }),
  RiveView: (props: ViewProps) => <View testID="rive-view" {...props} />,
};
