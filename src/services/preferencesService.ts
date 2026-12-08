import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import { logger } from '@/lib/logger';
import { getSupabaseClient } from '@/lib/supabase';
import { SupportedLanguage, UserPreferences } from '@/types/models';

const PREFERENCES_STORAGE_KEY = 'keepsake.user_preferences.v1';

export function detectDeviceLanguage(): SupportedLanguage {
  const code = Localization.getLocales()[0]?.languageCode?.toLowerCase();
  if (code === 'de') return 'de';
  if (code === 'es') return 'es';
  return 'en';
}

export function detectDeviceTimezone(): string {
  const tz = Localization.getCalendars()[0]?.timeZone;
  if (tz && tz.length > 0 && tz.length <= 64) {
    return tz;
  }
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getDefaultPreferences(): UserPreferences {
  return {
    language: detectDeviceLanguage(),
    timezone: detectDeviceTimezone(),
    notificationTime: '08:30',
    notificationEnabled: false,
    onboardingCompleted: false,
  };
}

export async function loadLocalPreferences(): Promise<UserPreferences> {
  const defaults = getDefaultPreferences();
  try {
    const raw = await AsyncStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      language:
        parsed.language === 'en' || parsed.language === 'de' || parsed.language === 'es'
          ? parsed.language
          : defaults.language,
      timezone: detectDeviceTimezone(), // Always keep timezone fresh on device travel/DST
      notificationTime:
        typeof parsed.notificationTime === 'string'
          ? parsed.notificationTime
          : defaults.notificationTime,
      notificationEnabled:
        typeof parsed.notificationEnabled === 'boolean'
          ? parsed.notificationEnabled
          : defaults.notificationEnabled,
      onboardingCompleted:
        typeof parsed.onboardingCompleted === 'boolean'
          ? parsed.onboardingCompleted
          : defaults.onboardingCompleted,
    };
  } catch {
    return defaults;
  }
}

export async function saveLocalPreferences(prefs: UserPreferences): Promise<void> {
  await AsyncStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
}

export async function syncPreferencesFromServer(
  userId: string,
  localPrefs: UserPreferences
): Promise<UserPreferences> {
  const supabase = getSupabaseClient();
  if (!supabase) return localPrefs;

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('language, timezone, notification_time, notification_enabled')
      .eq('id', userId)
      .single();

    if (error || !data) {
      // Push local preferences up if profile was just created
      await pushPreferencesToServer(userId, localPrefs);
      return localPrefs;
    }

    const merged: UserPreferences = {
      ...localPrefs,
      language: data.language,
      timezone: detectDeviceTimezone(),
      notificationTime: data.notification_time,
      notificationEnabled: data.notification_enabled,
    };

    await saveLocalPreferences(merged);
    // Keep server timezone up to date when user travels
    if (data.timezone !== merged.timezone) {
      await pushPreferencesToServer(userId, merged);
    }
    return merged;
  } catch (err) {
    logger.warn('Failed to sync preferences from server', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
    return localPrefs;
  }
}

export async function pushPreferencesToServer(
  userId: string,
  prefs: UserPreferences
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  try {
    await supabase.from('profiles').upsert(
      {
        id: userId,
        language: prefs.language,
        timezone: prefs.timezone,
        notification_time: prefs.notificationTime,
        notification_enabled: prefs.notificationEnabled,
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    logger.warn('Failed to persist preferences to Supabase', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
  }
}

export async function clearLocalPreferences(): Promise<void> {
  await AsyncStorage.removeItem(PREFERENCES_STORAGE_KEY);
}
