import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { TimePickerModal } from '@/components/TimePickerModal';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { LANGUAGE_OPTIONS } from '@/i18n';
import { colors, radii, spacing } from '@/theme';

export default function OnboardingScreen() {
  const router = useRouter();
  const { signInApple, signInGoogle } = useAuth();
  const { preferences, permissionState, t, setLanguage, setNotificationSettings, completeOnboarding } =
    usePreferences();

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState(preferences.notificationTime);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [busyAction, setBusyAction] = useState<'apple' | 'google' | 'guest' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleSaveReminderAndAdvance = async () => {
    await setNotificationSettings({
      enabled: reminderEnabled,
      time: reminderTime,
      requestPermission: reminderEnabled,
    });
    setStep(2);
  };

  const handleContinueAsGuest = async () => {
    setBusyAction('guest');
    await completeOnboarding();
    router.replace('/(tabs)');
  };

  const handleAuth = async (provider: 'apple' | 'google') => {
    setAuthError(null);
    setBusyAction(provider);
    const result = provider === 'apple' ? await signInApple() : await signInGoogle();
    setBusyAction(null);

    if (result.ok) {
      await completeOnboarding();
      router.replace('/(tabs)');
      return;
    }

    if (result.code === 'NOT_CONFIGURED') {
      setAuthError(t.auth.notConfigured);
    } else if (result.code === 'CANCELLED') {
      setAuthError(t.auth.cancelled);
    } else {
      setAuthError(t.auth.genericError);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.progressRow}>
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={[styles.dot, step >= idx && styles.dotActive]} />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {step === 0 ? (
          <View style={styles.stepWrap}>
            <View style={styles.brandMark}>
              <Ionicons name="hourglass-outline" size={28} color={colors.accent} />
            </View>
            <Text variant="overline" tone="accent" style={styles.eyebrow}>
              {t.onboarding.welcomeEyebrow}
            </Text>
            <Text variant="titleLarge" style={styles.title}>
              {t.onboarding.welcomeTitle}
            </Text>
            <Text variant="body" tone="secondary" style={styles.body}>
              {t.onboarding.welcomeBody}
            </Text>

            <View style={styles.sectionBlock}>
              <Text variant="overline" tone="secondary" style={styles.sectionLabel}>
                {t.onboarding.languageTitle}
              </Text>
              <View style={styles.languageRow}>
                {LANGUAGE_OPTIONS.map((opt) => {
                  const selected = preferences.language === opt.code;
                  return (
                    <Pressable
                      key={opt.code}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => void setLanguage(opt.code)}
                      style={[styles.langPill, selected && styles.langPillSelected]}
                    >
                      <Text
                        variant="bodyMedium"
                        tone={selected ? 'primary' : 'secondary'}
                      >
                        {opt.nativeLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        ) : null}

        {step === 1 ? (
          <View style={styles.stepWrap}>
            <View style={styles.brandMark}>
              <Ionicons name="notifications-outline" size={26} color={colors.accent} />
            </View>
            <Text variant="titleLarge" style={styles.title}>
              {t.onboarding.reminderTitle}
            </Text>
            <Text variant="body" tone="secondary" style={styles.body}>
              {t.onboarding.reminderSubtitle}
            </Text>

            <Surface style={styles.reminderCard}>
              <View style={styles.settingRow}>
                <Text variant="bodyMedium">{t.onboarding.reminderToggle}</Text>
                <Switch
                  value={reminderEnabled}
                  onValueChange={setReminderEnabled}
                  trackColor={{ false: colors.surfaceMuted, true: colors.accent }}
                  thumbColor={colors.surface}
                />
              </View>

              {reminderEnabled ? (
                <>
                  <View style={styles.rowDivider} />
                  <Pressable
                    style={styles.settingRow}
                    onPress={() => setShowTimePicker(true)}
                  >
                    <Text variant="body" tone="secondary">
                      {t.onboarding.reminderTimeLabel}
                    </Text>
                    <View style={styles.timeBadge}>
                      <Text variant="bodyMedium" tone="accent">
                        {reminderTime}
                      </Text>
                    </View>
                  </Pressable>
                </>
              ) : null}
            </Surface>

            {permissionState === 'denied' ? (
              <Text variant="caption" tone="muted" style={styles.permissionHint}>
                {t.onboarding.reminderDeniedNote}
              </Text>
            ) : null}
          </View>
        ) : null}

        {step === 2 ? (
          <View style={styles.stepWrap}>
            <View style={styles.brandMark}>
              <Ionicons name="lock-closed-outline" size={26} color={colors.accent} />
            </View>
            <Text variant="titleLarge" style={styles.title}>
              {t.onboarding.accountTitle}
            </Text>
            <Text variant="body" tone="secondary" style={styles.body}>
              {t.onboarding.accountSubtitle}
            </Text>

            {authError ? (
              <Surface tone="subtle" style={styles.errorBox}>
                <Text variant="caption" tone="danger">
                  {authError}
                </Text>
              </Surface>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {step === 0 ? (
          <Button label={t.common.continue} onPress={() => setStep(1)} />
        ) : null}

        {step === 1 ? (
          <View style={styles.footerStack}>
            <Button
              label={t.common.continue}
              onPress={() => void handleSaveReminderAndAdvance()}
            />
            <Button label={t.common.back} variant="ghost" onPress={() => setStep(0)} />
          </View>
        ) : null}

        {step === 2 ? (
          <View style={styles.footerStack}>
            <Button
              label={t.onboarding.continueApple}
              icon={<Ionicons name="logo-apple" size={18} color={colors.inkInverse} />}
              loading={busyAction === 'apple'}
              disabled={busyAction !== null}
              onPress={() => void handleAuth('apple')}
            />
            <Button
              label={t.onboarding.continueGoogle}
              variant="secondary"
              icon={<Ionicons name="logo-google" size={17} color={colors.inkPrimary} />}
              loading={busyAction === 'google'}
              disabled={busyAction !== null}
              onPress={() => void handleAuth('google')}
            />
            <Button
              label={t.onboarding.continueGuest}
              variant="ghost"
              loading={busyAction === 'guest'}
              disabled={busyAction !== null}
              onPress={() => void handleContinueAsGuest()}
            />
          </View>
        ) : null}
      </View>

      <TimePickerModal
        visible={showTimePicker}
        time={reminderTime}
        title={t.onboarding.reminderTimeLabel}
        confirmLabel={t.common.done}
        cancelLabel={t.common.cancel}
        onConfirm={(next) => {
          setReminderTime(next);
          setShowTimePicker(false);
        }}
        onCancel={() => setShowTimePicker(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  dot: {
    width: 24,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.surfaceMuted,
  },
  dotActive: {
    backgroundColor: colors.accent,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
  },
  stepWrap: {
    flex: 1,
  },
  brandMark: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  eyebrow: {
    marginBottom: spacing.xs,
  },
  title: {
    marginBottom: spacing.md,
  },
  body: {
    lineHeight: 24,
  },
  sectionBlock: {
    marginTop: spacing.xl,
  },
  sectionLabel: {
    marginBottom: spacing.sm,
  },
  languageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  langPill: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  langPillSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  reminderCard: {
    marginTop: spacing.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  rowDivider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: spacing.xs,
  },
  timeBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  permissionHint: {
    marginTop: spacing.md,
  },
  errorBox: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#E8C5BE',
    backgroundColor: colors.terracottaSoft,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  footerStack: {
    gap: spacing.sm,
  },
});
