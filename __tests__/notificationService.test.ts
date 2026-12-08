import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  extractDeepLinkFromNotification,
  syncDailyMotivationSchedule,
} from '@/services/notificationService';

describe('notificationService (MOT-06..08, NOT-01..07)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it('MOT-06 & NOT-01 & NOT-07: schedules daily local CALENDAR notification at user time', async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue('daily-id-1');

    const result = await syncDailyMotivationSchedule({
      enabled: true,
      time: '07:45',
      language: 'en',
    });

    expect(result.scheduled).toBe(true);
    expect(result.identifier).toBe('daily-id-1');
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        trigger: expect.objectContaining({
          type: 'calendar',
          hour: 7,
          minute: 45,
          repeats: true,
        }),
      })
    );
  });

  it('MOT-07 & NOT-04: cancels previous daily notification before scheduling a new one to prevent duplicates', async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
    (Notifications.scheduleNotificationAsync as jest.Mock)
      .mockResolvedValueOnce('daily-id-1')
      .mockResolvedValueOnce('daily-id-2');

    await syncDailyMotivationSchedule({ enabled: true, time: '08:00', language: 'en' });
    await syncDailyMotivationSchedule({ enabled: true, time: '09:30', language: 'en' });

    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('daily-id-1');
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });

  it('MOT-08 & NOT-05: handles denied permission gracefully without throwing', async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });

    const result = await syncDailyMotivationSchedule({
      enabled: true,
      time: '08:30',
      language: 'en',
      requestPermissionIfNeeded: true,
    });

    expect(result.scheduled).toBe(false);
    expect(result.permissionState).toBe('denied');
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('NOT-03: extracts valid deep link for capsule notifications and ignores malformed IDs', () => {
    const validUuid = '11111111-2222-3333-4444-555555555555';
    const response = {
      notification: {
        request: {
          content: {
            data: { type: 'capsule_unlocked', capsuleId: validUuid },
          },
        },
      },
    } as unknown as Notifications.NotificationResponse;

    expect(extractDeepLinkFromNotification(response)).toBe(`/capsule/${validUuid}`);

    const badResponse = {
      notification: {
        request: {
          content: {
            data: { type: 'capsule_unlocked', capsuleId: '../etc/passwd' },
          },
        },
      },
    } as unknown as Notifications.NotificationResponse;

    expect(extractDeepLinkFromNotification(badResponse)).toBeNull();
  });
});
