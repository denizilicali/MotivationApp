import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { colors, spacing } from '@/theme';

export default function AuthModalScreen() {
  const router = useRouter();
  const { signInApple, signInGoogle } = useAuth();
  const { t } = usePreferences();

  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSignIn = async (provider: 'apple' | 'google') => {
    setErrorMessage(null);
    setBusy(provider);
    const result = provider === 'apple' ? await signInApple() : await signInGoogle();
    setBusy(null);

    if (result.ok) {
      router.back();
      return;
    }

    if (result.code === 'NOT_CONFIGURED') {
      setErrorMessage(t.auth.notConfigured);
    } else if (result.code === 'CANCELLED') {
      setErrorMessage(t.auth.cancelled);
    } else {
      setErrorMessage(t.auth.genericError);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.close}
          onPress={() => router.back()}
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={22} color={colors.inkPrimary} />
        </Pressable>
      </View>

      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Ionicons name="key-outline" size={26} color={colors.accent} />
        </View>
        <Text variant="titleLarge" style={styles.title}>
          {t.auth.title}
        </Text>
        <Text variant="body" tone="secondary" style={styles.subtitle}>
          {t.auth.subtitle}
        </Text>

        {errorMessage ? (
          <Surface style={styles.errorBox}>
            <Text variant="caption" tone="danger">
              {errorMessage}
            </Text>
          </Surface>
        ) : null}

        <View style={styles.actions}>
          <Button
            label={t.auth.appleButton}
            icon={<Ionicons name="logo-apple" size={18} color={colors.inkInverse} />}
            loading={busy === 'apple'}
            disabled={busy !== null}
            onPress={() => void handleSignIn('apple')}
          />
          <Button
            label={t.auth.googleButton}
            variant="secondary"
            icon={<Ionicons name="logo-google" size={17} color={colors.inkPrimary} />}
            loading={busy === 'google'}
            disabled={busy !== null}
            onPress={() => void handleSignIn('google')}
          />
        </View>

        <Text variant="caption" tone="muted" align="center" style={styles.privacyNote}>
          {t.auth.privacyNote}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    marginBottom: spacing.sm,
  },
  subtitle: {
    lineHeight: 23,
    marginBottom: spacing.xl,
  },
  errorBox: {
    marginBottom: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.terracottaSoft,
    borderColor: '#E8C5BE',
  },
  actions: {
    gap: spacing.sm,
  },
  privacyNote: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.md,
  },
});
