import {
  cancelAllScheduledNotificationsAsync,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
} from 'expo-notifications';

import { readNotificationPlan } from './readNotificationPlan';
import { requestNotificationPermission, rescheduleNotifications } from './scheduleNotifications';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  setNotificationChannelAsync: jest.fn(async () => null),
}));
jest.mock('../../db/client', () => ({ db: {} }));
jest.mock('./readNotificationPlan', () => ({ readNotificationPlan: jest.fn() }));

const permission = (granted: boolean, canAskAgain = true) =>
  ({ granted, canAskAgain }) as Awaited<ReturnType<typeof getPermissionsAsync>>;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('requestNotificationPermission', () => {
  it('does not ask again once granted', async () => {
    jest.mocked(getPermissionsAsync).mockResolvedValue(permission(true));
    await expect(requestNotificationPermission()).resolves.toBe(true);
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('asks while it can, without the badge', async () => {
    jest.mocked(getPermissionsAsync).mockResolvedValue(permission(false));
    jest.mocked(requestPermissionsAsync).mockResolvedValue(permission(true));
    await expect(requestNotificationPermission()).resolves.toBe(true);
    expect(requestPermissionsAsync).toHaveBeenCalledWith({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
  });

  it('is refused without asking once the phone no longer lets it ask', async () => {
    jest.mocked(getPermissionsAsync).mockResolvedValue(permission(false, false));
    await expect(requestNotificationPermission()).resolves.toBe(false);
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe('rescheduleNotifications', () => {
  const at = new Date('2026-12-02T06:00:00Z');

  it('schedules the plan with its text, then cancels what it no longer holds', async () => {
    jest.mocked(getPermissionsAsync).mockResolvedValue(permission(true));
    jest
      .mocked(getAllScheduledNotificationsAsync)
      .mockResolvedValue([
        { identifier: 'morning:2026-12-02' },
        { identifier: 'eveningSort:2026-12-01' },
      ] as Awaited<ReturnType<typeof getAllScheduledNotificationsAsync>>);
    jest.mocked(readNotificationPlan).mockReturnValue([
      { kind: 'morning', id: 'morning:2026-12-02', at },
      { kind: 'laundryDry', id: 'laundryDry:x', at, pieceCount: 3 },
    ]);
    await rescheduleNotifications();
    // Never left with nothing: what is no longer planned goes last.
    expect(cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
    expect(cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(cancelScheduledNotificationAsync).toHaveBeenCalledWith('eveningSort:2026-12-01');
    expect(
      jest.mocked(cancelScheduledNotificationAsync).mock.invocationCallOrder[0],
    ).toBeGreaterThan(Math.max(...jest.mocked(scheduleNotificationAsync).mock.invocationCallOrder));
    expect(jest.mocked(scheduleNotificationAsync).mock.calls.map(([request]) => request)).toEqual([
      {
        identifier: 'morning:2026-12-02',
        content: {
          title: 'Votre tenue du jour est prête',
          body: 'Choisie selon la météo et votre journée.',
          sound: 'default',
        },
        trigger: { type: 'date', date: at, channelId: 'reminders' },
      },
      {
        identifier: 'laundryDry:x',
        content: {
          title: 'Le linge est sec',
          body: '3 pièces attendent sur l’étendoir.',
          sound: 'default',
        },
        trigger: { type: 'date', date: at, channelId: 'reminders' },
      },
    ]);
  });

  it('cancels everything when the permission was taken back', async () => {
    jest.mocked(getPermissionsAsync).mockResolvedValue(permission(false));
    jest
      .mocked(readNotificationPlan)
      .mockReturnValue([{ kind: 'eveningSort', id: 'eveningSort:2026-12-01', at }]);
    await rescheduleNotifications();
    expect(cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
