import { fireEvent, render, screen } from '@testing-library/react-native';

import '../../i18n';
import { clearDayOverride, dayProgram, setDayOverride } from '../../db/repositories/program';
import type { DayContext } from '../../domain/types';
import { bumpSettingsRevision } from '../shared/settingsRevision';
import { DayProgramSheet } from './DayProgramSheet';

jest.mock(
  'react-native-reanimated',
  () => jest.requireActual('../../test/animationMocks').reanimated,
);
jest.mock('react-native-worklets', () => jest.requireActual('../../test/animationMocks').worklets);
jest.mock('react-native-gesture-handler', () => ({
  ...jest.requireActual('../../test/animationMocks').gestureHandler,
  GestureHandlerRootView: jest.requireActual('react-native').View,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('../../db/client', () => ({ db: {} }));
jest.mock('../../db/repositories/program', () => ({
  dayProgram: jest.fn(),
  setDayOverride: jest.fn(),
  clearDayOverride: jest.fn(),
}));
jest.mock('../shared/settingsRevision', () => ({ bumpSettingsRevision: jest.fn() }));

const DATE = '2026-11-17';
const OFFICE: DayContext = {
  activity: 'office',
  commuteModes: ['walking', 'bike'],
  occasion: 'everyday',
};

function renderSheet(override: boolean) {
  jest.mocked(dayProgram).mockReturnValue({
    weekdayActivity: 'office',
    override: override ? { activity: null, commuteModes: null, occasion: 'festive' } : null,
  });
  return render(<DayProgramSheet date={DATE} context={OFFICE} onClose={jest.fn()} />);
}

beforeEach(() => jest.clearAllMocks());

describe('DayProgramSheet', () => {
  it("shows the day's program, without the way back to the week", async () => {
    await renderSheet(false);
    expect(screen.getByRole('button', { name: 'Bureau' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Vélo' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Voiture' })).not.toBeSelected();
    expect(screen.getByRole('button', { name: 'Quotidien' })).toBeSelected();
    expect(screen.queryByRole('button', { name: 'Revenir à la semaine type' })).toBeNull();
  });

  it('changes today only and recomputes at once', async () => {
    await renderSheet(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Télétravail' }));
    expect(setDayOverride).toHaveBeenLastCalledWith(expect.anything(), DATE, {
      activity: 'remote',
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Festif' }));
    expect(setDayOverride).toHaveBeenLastCalledWith(expect.anything(), DATE, {
      occasion: 'festive',
    });
    expect(bumpSettingsRevision).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'Revenir à la semaine type' })).toBeTruthy();
  });

  it('toggles a commute, keeping the modes in their order', async () => {
    await renderSheet(false);
    await fireEvent.press(screen.getByRole('button', { name: 'À pied' }));
    expect(setDayOverride).toHaveBeenLastCalledWith(expect.anything(), DATE, {
      commuteModes: ['bike'],
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Trottinette' }));
    expect(setDayOverride).toHaveBeenLastCalledWith(expect.anything(), DATE, {
      commuteModes: ['walking', 'bike', 'scooter'],
    });
  });

  it('writes nothing when the chosen activity is tapped again', async () => {
    await renderSheet(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Bureau' }));
    expect(setDayOverride).not.toHaveBeenCalled();
  });

  it('goes back to the week', async () => {
    await renderSheet(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Revenir à la semaine type' }));
    expect(clearDayOverride).toHaveBeenCalledWith(expect.anything(), DATE);
    expect(bumpSettingsRevision).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Revenir à la semaine type' })).toBeNull();
  });
});
