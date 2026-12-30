import * as Notifications from 'expo-notifications';

import { scheduleAnniversaries } from '../anniversaries';
import { scheduleRequestNotices } from '../requestNotices';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('')),
}));

const n = jest.mocked(Notifications);
const scheduled = ['anniversary-1', 'request-2026-12-13'].map((identifier) => ({ identifier }));
const morning = new Date(2026, 11, 12, 9, 0);

beforeEach(() => {
  jest.clearAllMocks();
  n.getAllScheduledNotificationsAsync.mockResolvedValue(
    scheduled as unknown as Notifications.NotificationRequest[],
  );
});

describe('notices of each kind', () => {
  it('anniversaries clear their own notices and leave the requests', async () => {
    await scheduleAnniversaries(false, 'The Museum', [], morning);
    expect(n.cancelScheduledNotificationAsync.mock.calls).toEqual([['anniversary-1']]);
  });

  it('requests clear their own and schedule the week ahead, each evening', async () => {
    await scheduleRequestNotices(true, 'The Museum', false, morning);
    expect(n.cancelScheduledNotificationAsync.mock.calls).toEqual([['request-2026-12-13']]);
    const first = n.scheduleNotificationAsync.mock.calls[0]?.[0];
    expect(n.scheduleNotificationAsync).toHaveBeenCalledTimes(7);
    expect(first?.identifier).toBe('request-2026-12-12');
    expect(first?.content.data).toEqual({ request: '2026-12-12' });
  });

  it('schedules nothing when the request notices are off', async () => {
    await scheduleRequestNotices(false, 'The Museum', false, morning);
    expect(n.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
