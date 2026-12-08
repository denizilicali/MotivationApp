import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_400Regular_Italic,
  PlayfairDisplay_500Medium,
} from '@expo-google-fonts/playfair-display';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { PreferencesProvider, usePreferences } from '@/context/PreferencesContext';
import { PurchasesProvider } from '@/context/PurchasesContext';
import {
  configureNotificationPresentation,
  extractDeepLinkFromNotification,
} from '@/services/notificationService';
import { colors } from '@/theme';

configureNotificationPresentation();

function RootNavigator() {
  const router = useRouter();
  const segments = useSegments();
  const { isLoading: authLoading } = useAuth();
  const { preferences, isLoaded: prefsLoaded } = usePreferences();

  // Route first-time users to minimal onboarding once preferences are loaded
  useEffect(() => {
    if (!prefsLoaded || authLoading) return;
    const inOnboarding = segments[0] === 'onboarding';

    if (!preferences.onboardingCompleted && !inOnboarding) {
      router.replace('/onboarding');
    }
  }, [prefsLoaded, authLoading, preferences.onboardingCompleted, segments, router]);

  // Deep link handling when user taps a push/local notification (NOT-03)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const handleResponse = (response: Notifications.NotificationResponse | null) => {
      const target = extractDeepLinkFromNotification(response);
      if (target) {
        router.push(target as never);
      }
    };

    void Notifications.getLastNotificationResponseAsync().then((initialResponse) => {
      if (initialResponse) {
        handleResponse(initialResponse);
      }
    });

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      handleResponse(response);
    });

    return () => subscription.remove();
  }, [router]);

  return (
    <>
      <StatusBar style="dark" backgroundColor={colors.background} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'fade_from_bottom',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="auth" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="favorites" options={{ headerShown: false }} />
        <Stack.Screen name="privacy" options={{ headerShown: false }} />
        <Stack.Screen name="capsule/create" options={{ headerShown: false }} />
        <Stack.Screen name="capsule/[id]" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_400Regular,
    PlayfairDisplay_400Regular_Italic,
    PlayfairDisplay_500Medium,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  // Keep the paper-coloured background while fonts load (avoids a flash of system fonts)
  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <PreferencesProvider>
          <PurchasesProvider>
            <RootNavigator />
          </PurchasesProvider>
        </PreferencesProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
