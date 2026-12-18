import { render, screen } from '@testing-library/react-native';

import { animationControls } from '../test/animationMocks';
import { riveControls } from '../test/riveMock';
import { Mascot } from './Mascot';

jest.mock('react-native-reanimated', () => jest.requireActual('../test/animationMocks').reanimated);
jest.mock('@rive-app/react-native', () => jest.requireActual('../test/riveMock').rive);

const LABEL = 'Personnage météo : grenouille en tenue de pluie';

describe('Mascot', () => {
  afterEach(() => {
    animationControls.reducedMotion = false;
    riveControls.loaded = true;
    riveControls.viewReady = true;
    riveControls.failed = false;
    jest.restoreAllMocks();
  });

  it('plays the frog state machine', async () => {
    await render(<Mascot accessibilityLabel={LABEL} />);
    const view = screen.getByTestId('rive-view');
    expect(view.props).toMatchObject({
      artboardName: 'Frog',
      stateMachineName: 'Mascot',
      autoPlay: true,
      paused: false,
    });
  });

  it('keeps the frog still with reduced motion once its first frame is drawn', async () => {
    animationControls.reducedMotion = true;
    await render(<Mascot accessibilityLabel={LABEL} />);
    expect(screen.getByTestId('rive-view').props).toMatchObject({ autoPlay: true, paused: true });
  });

  it('plays with reduced motion until the view is ready, so the frog is drawn', async () => {
    animationControls.reducedMotion = true;
    riveControls.viewReady = false;
    await render(<Mascot accessibilityLabel={LABEL} />);
    expect(screen.getByTestId('rive-view').props).toMatchObject({ autoPlay: true, paused: false });
  });

  it('is an image named by its label', async () => {
    await render(<Mascot accessibilityLabel={LABEL} />);
    expect(screen.getByRole('image', { name: LABEL })).toBeOnTheScreen();
  });

  it('is hidden from assistive technologies without a label', async () => {
    await render(<Mascot />);
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('keeps its frame while the file loads', async () => {
    riveControls.loaded = false;
    await render(<Mascot accessibilityLabel={LABEL} />);
    expect(screen.queryByTestId('rive-view')).toBeNull();
    expect(screen.getByRole('image', { name: LABEL })).toHaveStyle({ width: 116, height: 232 });
  });

  it('warns in development when the file fails to load, and keeps an empty frame', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    riveControls.failed = true;
    await render(<Mascot accessibilityLabel={LABEL} />);
    expect(screen.queryByTestId('rive-view')).toBeNull();
    expect(screen.getByRole('image', { name: LABEL })).toHaveStyle({ width: 116, height: 232 });
    expect(warn).toHaveBeenCalledWith('Mascot: mock load error');
  });
});
