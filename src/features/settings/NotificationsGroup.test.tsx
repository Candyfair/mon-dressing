import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

import '../../i18n';
import {
  notificationsAllowed,
  requestNotificationPermission,
  rescheduleNotifications,
} from '../notifications/scheduleNotifications';
import { NotificationsGroup } from './NotificationsGroup';

jest.mock('../notifications/scheduleNotifications', () => ({
  notificationsAllowed: jest.fn(async () => true),
  requestNotificationPermission: jest.fn(),
  rescheduleNotifications: jest.fn(async () => undefined),
}));

const OFF = {
  morningNotification: false,
  eveningSortNotification: false,
  laundryDryNotification: false,
};
const REFUSED = 'Notifications refusées : autorisez-les dans les réglages du téléphone.';

beforeEach(() => {
  jest.clearAllMocks();
});

describe('NotificationsGroup', () => {
  it('turns a notification on once the permission is granted', async () => {
    jest.mocked(requestNotificationPermission).mockResolvedValue(true);
    const update = jest.fn();
    await render(<NotificationsGroup settings={OFF} update={update} />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Tenue du matin' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith({ morningNotification: true }));
    expect(rescheduleNotifications).toHaveBeenCalled();
    expect(screen.queryByText(REFUSED)).toBeNull();
  });

  it('stays off and says why when the permission is refused', async () => {
    jest.mocked(requestNotificationPermission).mockResolvedValue(false);
    const update = jest.fn();
    await render(<NotificationsGroup settings={OFF} update={update} />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Linge sec' }));
    expect(await screen.findByText(REFUSED)).toBeOnTheScreen();
    expect(update).not.toHaveBeenCalled();
  });

  it('says so on the rows still on once the permission was taken back', async () => {
    jest.mocked(notificationsAllowed).mockResolvedValueOnce(false);
    await render(
      <NotificationsGroup settings={{ ...OFF, morningNotification: true }} update={jest.fn()} />,
    );
    expect(await screen.findAllByText(REFUSED)).toHaveLength(1);
  });

  it('drops the refusal once allowed in the phone’s settings', async () => {
    jest.mocked(requestNotificationPermission).mockResolvedValue(false);
    await render(<NotificationsGroup settings={OFF} update={jest.fn()} />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Linge sec' }));
    expect(await screen.findByText(REFUSED)).toBeOnTheScreen();
    // Back in the app: the phone now answers yes.
    await act(async () => {
      // Already a mock in React Native's Jest setup.
      jest
        .mocked(AppState.addEventListener)
        .mock.calls.forEach(([, listener]) => listener('active'));
    });
    expect(screen.queryByText(REFUSED)).toBeNull();
  });

  it('turns a notification off without asking', async () => {
    const update = jest.fn();
    await render(
      <NotificationsGroup settings={{ ...OFF, eveningSortNotification: true }} update={update} />,
    );
    await fireEvent.press(screen.getByRole('switch', { name: 'Rappel du tri du soir' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith({ eveningSortNotification: false }));
    expect(requestNotificationPermission).not.toHaveBeenCalled();
  });
});
