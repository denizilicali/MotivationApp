import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { getTranslations } from '@/i18n';
import { TranslationDictionary } from '@/i18n/en';
import {
  getNotificationPermissionState,
  NotificationPermissionState,
  registerPushToken,
  syncDailyMotivationSchedule,
} from '@/services/notificationService';
import {
  getDefaultPreferences,
  loadLocalPreferences,
  pushPreferencesToServer,
  saveLocalPreferences,
  syncPreferencesFromServer,
} from '@/services/preferencesService';
import { SupportedLanguage, UserPreferences } from '@/types/models';

interface PreferencesContextValue {
  preferences: UserPreferences;
  isLoaded: boolean;
  permissionState: NotificationPermissionState;
  t: TranslationDictionary;
  setLanguage: (language: SupportedLanguage) => Promise<void>;
  setNotificationSettings: (params: {
    enabled: boolean;
    time?: string;
    requestPermission?: boolean;
  }) => Promise<NotificationPermissionState>;
  completeOnboarding: () => Promise<void>;
  refreshPermissionState: () => Promise<NotificationPermissionState>;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<UserPreferences>(getDefaultPreferences);
  const [isLoaded, setIsLoaded] = useState(false);
  const [permissionState, setPermissionState] =
    useState<NotificationPermissionState>('undetermined');

  const refreshPermissionState = useCallback(async () => {
    const state = await getNotificationPermissionState();
    setPermissionState(state);
    return state;
  }, []);

  // Load local preferences on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [local, perm] = await Promise.all([
        loadLocalPreferences(),
        getNotificationPermissionState(),
      ]);
      if (!mounted) return;
      setPreferences(local);
      setPermissionState(perm);
      setIsLoaded(true);

      // Re-sync local daily notification schedule cleanly on launch (handles DST / reboot)
      if (local.notificationEnabled && perm === 'granted') {
        await syncDailyMotivationSchedule({
          enabled: true,
          time: local.notificationTime,
          language: local.language,
        });
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Refresh permission status when returning from OS settings
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshPermissionState();
      }
    });
    return () => subscription.remove();
  }, [refreshPermissionState]);

  // Sync preferences with Supabase profile whenever user signs in
  useEffect(() => {
    if (!user || !isLoaded) return;
    let mounted = true;

    (async () => {
      const merged = await syncPreferencesFromServer(user.id, preferences);
      if (!mounted) return;
      setPreferences(merged);
      if (merged.notificationEnabled) {
        const res = await syncDailyMotivationSchedule({
          enabled: true,
          time: merged.notificationTime,
          language: merged.language,
        });
        if (mounted) {
          setPermissionState(res.permissionState);
        }
      }
    })();

    return () => {
      mounted = false;
    };
    // Intentionally triggered when authenticated user changes after initial load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isLoaded]);

  const persistPreferences = useCallback(
    async (next: UserPreferences) => {
      setPreferences(next);
      await saveLocalPreferences(next);
      if (user) {
        await pushPreferencesToServer(user.id, next);
      }
    },
    [user]
  );

  const setLanguage = useCallback(
    async (language: SupportedLanguage) => {
      const next: UserPreferences = { ...preferences, language };
      await persistPreferences(next);
      if (next.notificationEnabled) {
        await syncDailyMotivationSchedule({
          enabled: true,
          time: next.notificationTime,
          language: next.language,
        });
      }
    },
    [preferences, persistPreferences]
  );

  const setNotificationSettings = useCallback(
    async (params: { enabled: boolean; time?: string; requestPermission?: boolean }) => {
      const nextTime = params.time ?? preferences.notificationTime;
      const scheduleResult = await syncDailyMotivationSchedule({
        enabled: params.enabled,
        time: nextTime,
        language: preferences.language,
        requestPermissionIfNeeded: params.requestPermission ?? params.enabled,
      });

      setPermissionState(scheduleResult.permissionState);

      const effectiveEnabled = params.enabled && scheduleResult.permissionState === 'granted';
      const next: UserPreferences = {
        ...preferences,
        notificationTime: nextTime,
        notificationEnabled: effectiveEnabled,
      };
      await persistPreferences(next);

      if (effectiveEnabled && user) {
        void registerPushToken(user.id);
      }

      return scheduleResult.permissionState;
    },
    [preferences, persistPreferences, user]
  );

  const completeOnboarding = useCallback(async () => {
    const next: UserPreferences = { ...preferences, onboardingCompleted: true };
    await persistPreferences(next);
  }, [preferences, persistPreferences]);

  const t = useMemo(() => getTranslations(preferences.language), [preferences.language]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      preferences,
      isLoaded,
      permissionState,
      t,
      setLanguage,
      setNotificationSettings,
      completeOnboarding,
      refreshPermissionState,
    }),
    [
      preferences,
      isLoaded,
      permissionState,
      t,
      setLanguage,
      setNotificationSettings,
      completeOnboarding,
      refreshPermissionState,
    ]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}
