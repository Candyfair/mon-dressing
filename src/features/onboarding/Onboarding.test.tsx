import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import '../../i18n';
import { useSettingsData } from '../settings/useSettingsData';
import { finishOnboarding } from './finishOnboarding';
import { ReadyScreen } from './ReadyScreen';
import { CommuteStep, WeekStep } from './SetupSteps';
import { WelcomeScreen } from './WelcomeScreen';

jest.mock(
  'react-native-reanimated',
  () => jest.requireActual('../../test/animationMocks').reanimated,
);
jest.mock('react-native-worklets', () => jest.requireActual('../../test/animationMocks').worklets);
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('./finishOnboarding', () => ({ finishOnboarding: jest.fn() }));
jest.mock('../settings/useSettingsData', () => ({ useSettingsData: jest.fn() }));

const toggleCommute = jest.fn();
const setWeekday = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSettingsData).mockReturnValue({
    settings: { commuteModes: ['bike'] },
    program: {
      1: 'office',
      2: 'office',
      3: 'remote',
      4: 'office',
      5: 'remote',
      6: 'relax',
      7: 'relax',
    },
    toggleCommute,
    setWeekday,
  } as unknown as ReturnType<typeof useSettingsData>);
});

describe('onboarding', () => {
  it('opens on the promise, then the city (AL1)', async () => {
    await render(<WelcomeScreen />);
    expect(
      screen.getByText('Chaque matin, une tenue prête selon la météo et votre journée.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('image', { name: 'Personnage météo : grenouille' })).toBeOnTheScreen();
    expect(screen.queryByText('Découvrir avec un dressing de démo')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Créer mon dressing' }));
    expect(router.push).toHaveBeenCalledWith('/onboarding/city');
  });

  it('saves each day of the week, then goes on (AL3)', async () => {
    await render(<WeekStep />);
    expect(screen.getByRole('progressbar', { name: 'Étape 2 sur 3' })).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Télétravail' })[0]);
    expect(setWeekday).toHaveBeenCalledWith(1, 'remote');
    await fireEvent.press(screen.getByRole('button', { name: 'Continuer' }));
    expect(router.push).toHaveBeenCalledWith('/onboarding/commute');
  });

  it('toggles the commutes, then goes on (AL4)', async () => {
    await render(<CommuteStep />);
    expect(screen.getByRole('progressbar', { name: 'Étape 3 sur 3' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Voiture' }));
    expect(toggleCommute).toHaveBeenCalledWith('car');
    await fireEvent.press(screen.getByRole('button', { name: 'Continuer' }));
    expect(router.push).toHaveBeenCalledWith('/onboarding/ready');
  });

  it('goes back, or skips the whole setup to Today', async () => {
    await render(<CommuteStep />);
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }));
    expect(router.back).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Passer' }));
    expect(finishOnboarding).toHaveBeenCalledWith('today');
  });

  it('ends on the burst add, or later on Today (AL5)', async () => {
    await render(<ReadyScreen />);
    expect(screen.queryByText('Essayer avec le dressing de démo')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer l’ajout en rafale' }));
    expect(finishOnboarding).toHaveBeenLastCalledWith('burstAdd');
    await fireEvent.press(screen.getByRole('button', { name: 'Plus tard' }));
    expect(finishOnboarding).toHaveBeenLastCalledWith('today');
  });
});
