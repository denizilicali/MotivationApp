import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { TimePickerModal } from '@/components/TimePickerModal';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { usePurchases } from '@/context/PurchasesContext';
import { MANAGE_SUBSCRIPTION_URL } from '@/services/purchaseService';
import { LANGUAGE_OPTIONS } from '@/i18n';
import { colors, radii, spacing } from '@/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, isAuthenticated, signOut, deleteAccount } = useAuth();
  const { isPremium } = usePurchases();
  const { preferences, permissionState, t, setLanguage, setNotificationSettings } = usePreferences();

  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showSignOutDialog, setShowSignOutDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleToggleNotifications = async (nextValue: boolean) => {
    await setNotificationSettings({
      enabled: nextValue,
      requestPermission: nextValue,
    });
  };

  const handleConfirmTime = async (nextTime: string) => {
    setShowTimePicker(false);
    await setNotificationSettings({
      enabled: true,
      time: nextTime,
      requestPermission: true,
    });
  };

  const handleConfirmSignOut = async () => {
    setShowSignOutDialog(false);
    await signOut();
  };

  const handleConfirmDeleteAccount = async () => {
    setIsDeleting(true);
    const result = await deleteAccount();
    setIsDeleting(false);
    setShowDeleteDialog(false);

    if (result.ok) {
      router.replace('/onboarding');
    } else {
      Alert.alert(t.settings.deleteAccount, result.error ?? t.auth.genericError);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="titleLarge" style={styles.screenTitle}>
          {t.settings.title}
        </Text>

        {/* Account Section */}
        <Text variant="overline" tone="secondary" style={styles.sectionLabel}>
          {t.settings.sectionAccount}
        </Text>
        <Surface style={styles.card}>
          {isAuthenticated && user ? (
            <View>
              <View style={styles.accountHeader}>
                <View style={styles.avatar}>
                  <Ionicons name="person-outline" size={20} color={colors.accent} />
                </View>
                <View style={styles.accountInfo}>
                  <Text variant="bodyMedium">{t.settings.signedInAs}</Text>
                  <Text variant="caption" tone="secondary" numberOfLines={1}>
                    {user.email ?? user.provider.toUpperCase()}
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <Button
                label={t.common.signOut}
                variant="secondary"
                size="md"
                onPress={() => setShowSignOutDialog(true)}
              />
            </View>
          ) : (
            <View>
              <Text variant="heading" style={styles.guestTitle}>
                {t.settings.guestAccount}
              </Text>
              <Text variant="caption" tone="secondary" style={styles.guestSub}>
                {t.settings.guestSubtext}
              </Text>
              <Button
                label={t.common.signIn}
                size="md"
                onPress={() => router.push('/auth')}
              />
            </View>
          )}
        </Surface>

        {/* Premium Section */}
        <Text variant="overline" tone="secondary" style={styles.sectionLabel}>
          {t.premium.section}
        </Text>
        <Surface style={styles.card}>
          <View style={styles.accountHeader}>
            <View style={styles.avatar}>
              <Ionicons
                name={isPremium ? 'star' : 'star-outline'}
                size={20}
                color={colors.accent}
              />
            </View>
            <View style={styles.accountInfo}>
              <Text variant="bodyMedium">
                {isPremium ? t.premium.settingsActive : t.premium.settingsUpgrade}
              </Text>
              <Text variant="caption" tone="secondary">
                {isPremium ? t.premium.settingsActiveSub : t.premium.settingsUpgradeSub}
              </Text>
            </View>
          </View>
          <View style={styles.divider} />
          {isPremium ? (
            <Button
              label={t.premium.manage}
              variant="secondary"
              size="md"
              onPress={() => void Linking.openURL(MANAGE_SUBSCRIPTION_URL)}
            />
          ) : (
            <Button
              label={t.premium.settingsUpgrade}
              size="md"
              onPress={() => router.push('/paywall' as never)}
              testID="settings-upgrade"
            />
          )}
        </Surface>

        {/* Preferences Section */}
        <Text variant="overline" tone="secondary" style={styles.sectionLabel}>
          {t.settings.sectionPreferences}
        </Text>
        <Surface style={styles.card}>
          <View style={styles.row}>
            <Text variant="bodyMedium">{t.settings.dailyReminder}</Text>
            <Switch
              value={preferences.notificationEnabled && permissionState === 'granted'}
              onValueChange={(val) => void handleToggleNotifications(val)}
              trackColor={{ false: colors.surfaceMuted, true: colors.accent }}
              thumbColor={colors.surface}
            />
          </View>

          <View style={styles.divider} />

          <Pressable
            style={styles.row}
            onPress={() => setShowTimePicker(true)}
            accessibilityRole="button"
          >
            <Text variant="body" tone="secondary">
              {t.settings.reminderTime}
            </Text>
            <View style={styles.timePill}>
              <Text variant="bodyMedium" tone="accent">
                {preferences.notificationTime}
              </Text>
            </View>
          </Pressable>

          {permissionState === 'denied' ? (
            <View style={styles.deniedBox}>
              <Text variant="caption" tone="primary" style={styles.deniedTitle}>
                {t.settings.permissionDeniedTitle}
              </Text>
              <Text variant="caption" tone="secondary" style={styles.deniedBody}>
                {t.settings.permissionDeniedBody}
              </Text>
              <Pressable onPress={() => void Linking.openSettings()} style={styles.openSettingsBtn}>
                <Text variant="caption" tone="accent" style={styles.openSettingsText}>
                  {t.settings.openSystemSettings}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.divider} />

          <View>
            <Text variant="body" tone="secondary" style={styles.langLabel}>
              {t.settings.language}
            </Text>
            <View style={styles.langRow}>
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
                    <Text variant="caption" tone={selected ? 'primary' : 'secondary'}>
                      {opt.nativeLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Surface>

        {/* Privacy & Data Section */}
        <Text variant="overline" tone="secondary" style={styles.sectionLabel}>
          {t.settings.sectionPrivacy}
        </Text>
        <Surface style={styles.card}>
          <Pressable
            style={styles.row}
            onPress={() => router.push('/privacy')}
            accessibilityRole="button"
          >
            <Text variant="bodyMedium">{t.settings.privacyPolicy}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
          </Pressable>

          {isAuthenticated ? (
            <>
              <View style={styles.divider} />
              <Pressable
                style={styles.row}
                onPress={() => setShowDeleteDialog(true)}
                accessibilityRole="button"
                testID="delete-account-button"
              >
                <Text variant="bodyMedium" tone="danger">
                  {t.settings.deleteAccount}
                </Text>
                <Ionicons name="trash-outline" size={18} color={colors.terracotta} />
              </Pressable>
            </>
          ) : null}
        </Surface>

        <Text variant="caption" tone="muted" align="center" style={styles.version}>
          {t.appName} · {t.settings.version} 1.0.0
        </Text>
      </ScrollView>

      <TimePickerModal
        visible={showTimePicker}
        time={preferences.notificationTime}
        title={t.settings.reminderTime}
        confirmLabel={t.common.done}
        cancelLabel={t.common.cancel}
        onConfirm={(next) => void handleConfirmTime(next)}
        onCancel={() => setShowTimePicker(false)}
      />

      <ConfirmDialog
        visible={showSignOutDialog}
        title={t.settings.signOutTitle}
        body={t.settings.signOutBody}
        confirmLabel={t.common.signOut}
        cancelLabel={t.common.cancel}
        onConfirm={() => void handleConfirmSignOut()}
        onCancel={() => setShowSignOutDialog(false)}
      />

      <ConfirmDialog
        visible={showDeleteDialog}
        title={t.settings.deleteAccountTitle}
        body={t.settings.deleteAccountBody}
        confirmLabel={t.settings.deleteAccountConfirm}
        cancelLabel={t.common.cancel}
        destructive
        loading={isDeleting}
        onConfirm={() => void handleConfirmDeleteAccount()}
        onCancel={() => setShowDeleteDialog(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  screenTitle: {
    marginBottom: spacing.lg,
  },
  sectionLabel: {
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  card: {
    padding: spacing.md,
  },
  accountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  accountInfo: {
    flex: 1,
  },
  guestTitle: {
    marginBottom: 4,
    fontSize: 16,
  },
  guestSub: {
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: spacing.sm,
  },
  timePill: {
    backgroundColor: colors.accentSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  deniedBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.md,
    padding: spacing.sm,
  },
  deniedTitle: {
    fontWeight: '600',
    marginBottom: 2,
  },
  deniedBody: {
    marginBottom: spacing.xs,
  },
  openSettingsBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  openSettingsText: {
    fontWeight: '600',
  },
  langLabel: {
    marginBottom: spacing.xs,
  },
  langRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  langPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  langPillSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  version: {
    marginTop: spacing.xl,
  },
});
