import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getTranslations } from '@/i18n';
import { logger } from '@/lib/logger';
import { getSupabaseClient } from '@/lib/supabase';
import { parseNotificationTime } from '@/lib/validation';
import { SupportedLanguage } from '@/types/models';

const DAILY_NOTIFICATION_ID_KEY = 'keepsake.daily_notification_id.v1';
const DAILY_NOTIFICATION_TYPE = 'daily_motivation';

export type NotificationPermissionState = 'granted' | 'denied' | 'undetermined';

export interface DailyScheduleResult {
  scheduled: boolean;
  permissionState: NotificationPermissionState;
  identifier: string | null;
}

export function configureNotificationPresentation(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function ensureAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync('daily-motivation', {
    name: 'Daily Motivation',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'default',
  });

  await Notifications.setNotificationChannelAsync('time-capsules', {
    name: 'Time Capsules',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
  });
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    if (status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'denied';
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') {
      return 'granted';
    }
    const requested = await Notifications.requestPermissionsAsync();
    if (requested.status === 'granted') return 'granted';
    return 'denied';
  } catch (err) {
    logger.warn('Notification permission request failed', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
    return 'denied';
  }
}

/**
 * Cancels every previously scheduled daily motivation notification (both stored ID
 * and any tagged daily notifications) to strictly prevent duplicates (MOT-07, NOT-04).
 */
export async function cancelAllDailyNotifications(): Promise<void> {
  try {
    const storedId = await AsyncStorage.getItem(DAILY_NOTIFICATION_ID_KEY);
    if (storedId) {
      await Notifications.cancelScheduledNotificationAsync(storedId);
      await AsyncStorage.removeItem(DAILY_NOTIFICATION_ID_KEY);
    }

    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of scheduled) {
      if (item.content?.data?.type === DAILY_NOTIFICATION_TYPE) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }
  } catch (err) {
    logger.warn('Error cancelling existing daily notifications', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
  }
}

/**
 * Synchronizes the local daily motivation notification with user preferences.
 * Uses native CALENDAR trigger (hour + minute + repeats: true) which automatically
 * adapts to local time zones and Daylight Saving Time transitions (NOT-01, NOT-07).
 * Never throws if permission is denied (MOT-08, NOT-05).
 */
export async function syncDailyMotivationSchedule(params: {
  enabled: boolean;
  time: string; // HH:mm
  language: SupportedLanguage;
  requestPermissionIfNeeded?: boolean;
}): Promise<DailyScheduleResult> {
  await cancelAllDailyNotifications();

  if (!params.enabled) {
    const state = await getNotificationPermissionState();
    return { scheduled: false, permissionState: state, identifier: null };
  }

  const permissionState = params.requestPermissionIfNeeded
    ? await requestNotificationPermission()
    : await getNotificationPermissionState();

  if (permissionState !== 'granted') {
    return { scheduled: false, permissionState, identifier: null };
  }

  const parsed = parseNotificationTime(params.time);
  if (!parsed) {
    logger.warn('Invalid notification time format', { time: params.time });
    return { scheduled: false, permissionState, identifier: null };
  }

  try {
    await ensureAndroidChannels();
    const copy = getTranslations(params.language).notifications;

    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: copy.dailyTitle,
        body: copy.dailyBody,
        sound: 'default',
        data: {
          type: DAILY_NOTIFICATION_TYPE,
          url: '/(tabs)',
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
        hour: parsed.hour,
        minute: parsed.minute,
        repeats: true,
        ...(Platform.OS === 'android' ? { channelId: 'daily-motivation' } : {}),
      },
    });

    await AsyncStorage.setItem(DAILY_NOTIFICATION_ID_KEY, identifier);
    return { scheduled: true, permissionState: 'granted', identifier };
  } catch (err) {
    logger.warn('Failed to schedule daily notification', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
    return { scheduled: false, permissionState, identifier: null };
  }
}

/**
 * Registers the device's Expo Push Token with Supabase so backend capsule unlock
 * jobs can deliver push notifications when capsules become available (NOT-02).
 */
export async function registerPushToken(userId: string): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !Device.isDevice || Platform.OS === 'web') {
    return null;
  }

  const permissionState = await getNotificationPermissionState();
  if (permissionState !== 'granted') {
    return null;
  }

  try {
    const projectId =
      process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
      (Constants.expoConfig?.extra?.eas?.projectId as string | undefined);

    if (!projectId || projectId.includes('REPLACE_WITH')) {
      return null;
    }

    const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId });
    const expoPushToken = tokenResult.data;
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';

    await supabase.from('push_tokens').upsert(
      {
        user_id: userId,
        expo_push_token: expoPushToken,
        platform,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'expo_push_token' }
    );

    return expoPushToken;
  } catch (err) {
    logger.warn('Push token registration skipped or failed', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
    return null;
  }
}

/**
 * Extracts a safe in-app deep link route from a tapped notification payload (NOT-03).
 */
export function extractDeepLinkFromNotification(
  response: Notifications.NotificationResponse | null | undefined
): string | null {
  const data = response?.notification?.request?.content?.data as
    | { url?: unknown; capsuleId?: unknown; type?: unknown }
    | undefined;

  if (!data) return null;

  if (typeof data.capsuleId === 'string' && /^[0-9a-fA-F-]{36}$/.test(data.capsuleId)) {
    return `/capsule/${data.capsuleId}`;
  }

  if (typeof data.url === 'string' && data.url.startsWith('/')) {
    return data.url;
  }

  if (data.type === DAILY_NOTIFICATION_TYPE) {
    return '/(tabs)';
  }

  return null;
}
