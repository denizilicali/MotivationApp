import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { usePurchases } from '@/context/PurchasesContext';
import { interpolate } from '@/i18n';
import {
  CAPSULE_CONTENT_MAX,
  CAPSULE_TITLE_MAX,
  formatDisplayDateTime,
  validateCapsuleInput,
} from '@/lib/validation';
import {
  CapsuleServiceError,
  createLockedCapsule,
  listUserCapsules,
  loadCapsuleDraft,
  saveCapsuleDraft,
} from '@/services/capsuleService';
import { canCreateCapsule } from '@/services/purchaseService';
import { colors, radii, spacing } from '@/theme';

function addDays(base: Date, days: number): Date {
  const next = new Date(base.getTime());
  next.setDate(next.getDate() + days);
  next.setSeconds(0, 0);
  return next;
}

export default function CreateCapsuleScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { preferences, t } = usePreferences();
  const { isPremium } = usePurchases();

  const [step, setStep] = useState<'write' | 'preview'>('write');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [unlockAt, setUnlockAt] = useState<Date>(() => addDays(new Date(), 30));

  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    content?: string;
    unlockAt?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showLockConfirm, setShowLockConfirm] = useState(false);
  const [isLocking, setIsLocking] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);

  // Restore any unsaved draft (Capsule state #1: Draft)
  useEffect(() => {
    let mounted = true;
    (async () => {
      const draft = await loadCapsuleDraft();
      if (!mounted || !draft) return;
      setTitle(draft.title);
      setContent(draft.content);
      if (draft.unlockAt) {
        const parsed = new Date(draft.unlockAt);
        if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now()) {
          setUnlockAt(parsed);
        }
      }
      setDraftRestored(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-save draft locally whenever user writes
  useEffect(() => {
    if (!title.trim() && !content.trim()) return;
    const handle = setTimeout(() => {
      void saveCapsuleDraft({
        title,
        content,
        unlockAt: unlockAt.toISOString(),
      });
    }, 350);
    return () => clearTimeout(handle);
  }, [title, content, unlockAt]);

  const validateAndGetErrors = () => {
    const result = validateCapsuleInput({ title, content, unlockAt });
    const mapped: { title?: string; content?: string; unlockAt?: string } = {};
    if (result.errors.title) mapped.title = t.createCapsule.validationTitle;
    if (result.errors.content) mapped.content = t.createCapsule.validationMessage;
    if (result.errors.unlockAt) mapped.unlockAt = t.createCapsule.validationPast;
    setFieldErrors(mapped);
    return result.valid;
  };

  const handleGoToPreview = () => {
    setSubmitError(null);
    if (!validateAndGetErrors()) return;
    setStep('preview');
  };

  const handlePickerChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setPickerMode(null);
    }
    if (event.type === 'dismissed' || !selected) return;

    setUnlockAt((prev) => {
      const next = new Date(prev.getTime());
      if (pickerMode === 'date') {
        next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
      } else if (pickerMode === 'time') {
        next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
      }
      return next;
    });
    setFieldErrors((prev) => ({ ...prev, unlockAt: undefined }));
  };

  const handleRequestLock = async () => {
    setSubmitError(null);
    if (!validateAndGetErrors()) {
      setStep('write');
      return;
    }

    if (!isAuthenticated) {
      // Save draft immediately and navigate to auth modal
      void saveCapsuleDraft({ title, content, unlockAt: unlockAt.toISOString() });
      router.push('/auth');
      return;
    }

    // Free tier: limited number of simultaneously sealed capsules
    if (!isPremium) {
      try {
        const { capsules } = await listUserCapsules();
        const sealedCount = capsules.filter((c) => c.status !== 'opened').length;
        if (!canCreateCapsule(false, sealedCount)) {
          void saveCapsuleDraft({ title, content, unlockAt: unlockAt.toISOString() });
          router.push('/paywall?reason=limit' as never);
          return;
        }
      } catch {
        // Fail open: never block users because the count could not be loaded
      }
    }

    setShowLockConfirm(true);
  };

  const handleConfirmLock = async () => {
    setIsLocking(true);
    setSubmitError(null);

    try {
      await createLockedCapsule({
        title,
        content,
        unlockAt,
      });
      setShowLockConfirm(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(tabs)/capsules');
    } catch (err) {
      setShowLockConfirm(false);
      if (err instanceof CapsuleServiceError) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Unable to seal capsule right now.');
      }
    } finally {
      setIsLocking(false);
    }
  };

  const formattedUnlock = formatDisplayDateTime(unlockAt.toISOString(), preferences.language);

  const presets = [
    { label: t.createCapsule.quick1Week, days: 7 },
    { label: t.createCapsule.quick1Month, days: 30 },
    { label: t.createCapsule.quick6Months, days: 180 },
    { label: t.createCapsule.quick1Year, days: 365 },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.back}
          onPress={() => (step === 'preview' ? setStep('write') : router.back())}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={20} color={colors.inkPrimary} />
        </Pressable>
        <Text variant="heading">
          {step === 'write' ? t.createCapsule.title : t.createCapsule.stepPreview}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 'write' ? (
            <>
              {draftRestored ? (
                <Text variant="caption" tone="muted" style={styles.draftBadge}>
                  {t.createCapsule.draftSaved}
                </Text>
              ) : null}

              <TextField
                label={t.createCapsule.titleLabel}
                placeholder={t.createCapsule.titlePlaceholder}
                value={title}
                onChangeText={(val) => {
                  setTitle(val);
                  if (fieldErrors.title) setFieldErrors((p) => ({ ...p, title: undefined }));
                }}
                maxLength={CAPSULE_TITLE_MAX}
                characterCount={{ current: title.length, max: CAPSULE_TITLE_MAX }}
                error={fieldErrors.title}
                testID="capsule-title-input"
              />

              <View style={styles.fieldGap} />

              <TextField
                label={t.createCapsule.messageLabel}
                placeholder={t.createCapsule.messagePlaceholder}
                value={content}
                onChangeText={(val) => {
                  setContent(val);
                  if (fieldErrors.content) setFieldErrors((p) => ({ ...p, content: undefined }));
                }}
                multiline
                maxLength={CAPSULE_CONTENT_MAX}
                characterCount={{ current: content.length, max: CAPSULE_CONTENT_MAX }}
                error={fieldErrors.content}
                testID="capsule-message-input"
              />

              <View style={styles.fieldGap} />

              <Text variant="overline" tone="secondary" style={styles.unlockLabel}>
                {t.createCapsule.unlockLabel}
              </Text>

              <View style={styles.presetRow}>
                {presets.map((preset) => (
                  <Pressable
                    key={preset.days}
                    accessibilityRole="button"
                    onPress={() => {
                      setUnlockAt(addDays(new Date(), preset.days));
                      setFieldErrors((p) => ({ ...p, unlockAt: undefined }));
                    }}
                    style={styles.presetPill}
                  >
                    <Text variant="caption" tone="secondary">
                      {preset.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Surface style={styles.dateCard}>
                <Text variant="bodyMedium" style={styles.selectedDateText}>
                  {formattedUnlock}
                </Text>
                <View style={styles.pickerButtonsRow}>
                  <Pressable
                    style={styles.pickerTrigger}
                    onPress={() => setPickerMode(pickerMode === 'date' ? null : 'date')}
                    testID="pick-date-button"
                  >
                    <Ionicons name="calendar-outline" size={16} color={colors.accent} />
                    <Text variant="caption" tone="accent" style={styles.pickerTriggerText}>
                      {t.createCapsule.pickDate}
                    </Text>
                  </Pressable>

                  <Pressable
                    style={styles.pickerTrigger}
                    onPress={() => setPickerMode(pickerMode === 'time' ? null : 'time')}
                    testID="pick-time-button"
                  >
                    <Ionicons name="time-outline" size={16} color={colors.accent} />
                    <Text variant="caption" tone="accent" style={styles.pickerTriggerText}>
                      {t.createCapsule.pickTime}
                    </Text>
                  </Pressable>
                </View>

                {pickerMode ? (
                  <View style={styles.nativePickerWrap}>
                    <DateTimePicker
                      value={unlockAt}
                      mode={pickerMode}
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      minimumDate={pickerMode === 'date' ? new Date() : undefined}
                      onChange={handlePickerChange}
                      textColor={colors.inkPrimary}
                    />
                  </View>
                ) : null}
              </Surface>

              {fieldErrors.unlockAt ? (
                <Text
                  variant="caption"
                  tone="danger"
                  style={styles.errorText}
                  testID="capsule-date-error"
                >
                  {fieldErrors.unlockAt}
                </Text>
              ) : null}

              <View style={styles.bottomAction}>
                <Button
                  label={t.createCapsule.previewButton}
                  onPress={handleGoToPreview}
                  testID="capsule-preview-button"
                />
              </View>
            </>
          ) : (
            <>
              <Surface tone="accent" style={styles.previewNotice}>
                <Ionicons name="lock-closed-outline" size={18} color={colors.accent} />
                <Text variant="caption" tone="primary" style={styles.previewNoticeText}>
                  {t.createCapsule.previewNotice}
                </Text>
              </Surface>

              <Surface elevated style={styles.previewLetter}>
                <Text variant="overline" tone="accent" style={styles.previewMeta}>
                  {t.capsules.unlocksOn} · {formattedUnlock}
                </Text>
                <Text variant="titleMedium" style={styles.previewTitle}>
                  {title.trim()}
                </Text>
                <View style={styles.letterDivider} />
                <Text variant="letterBody" style={styles.previewBody}>
                  {content.trim()}
                </Text>
              </Surface>

              {!isAuthenticated ? (
                <Surface tone="subtle" style={styles.authNotice}>
                  <Text variant="heading" style={styles.authNoticeTitle}>
                    {t.createCapsule.authPromptTitle}
                  </Text>
                  <Text variant="caption" tone="secondary">
                    {t.createCapsule.authPromptBody}
                  </Text>
                </Surface>
              ) : null}

              {submitError ? (
                <Surface style={styles.submitErrorBox}>
                  <Text variant="caption" tone="danger">
                    {submitError}
                  </Text>
                </Surface>
              ) : null}

              <View style={styles.previewActions}>
                <Button
                  label={isAuthenticated ? t.createCapsule.lockButton : t.common.signIn}
                  icon={<Ionicons name="lock-closed-outline" size={17} color={colors.inkInverse} />}
                  onPress={handleRequestLock}
                  testID="capsule-lock-button"
                />
                <Button
                  label={t.common.back}
                  variant="ghost"
                  onPress={() => setStep('write')}
                />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={showLockConfirm}
        title={t.createCapsule.confirmTitle}
        body={interpolate(t.createCapsule.confirmBody, { date: formattedUnlock })}
        confirmLabel={t.createCapsule.confirmAction}
        cancelLabel={t.common.cancel}
        loading={isLocking}
        onConfirm={() => void handleConfirmLock()}
        onCancel={() => setShowLockConfirm(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  draftBadge: {
    marginBottom: spacing.sm,
  },
  fieldGap: {
    height: spacing.lg,
  },
  unlockLabel: {
    marginBottom: spacing.xs,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  presetPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dateCard: {
    padding: spacing.md,
  },
  selectedDateText: {
    marginBottom: spacing.sm,
  },
  pickerButtonsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  pickerTriggerText: {
    marginLeft: 6,
    fontWeight: '500',
  },
  nativePickerWrap: {
    marginTop: spacing.sm,
  },
  errorText: {
    marginTop: spacing.xs,
  },
  bottomAction: {
    marginTop: spacing.xl,
  },
  previewNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  previewNoticeText: {
    flex: 1,
    lineHeight: 19,
  },
  previewLetter: {
    padding: spacing.xl,
  },
  previewMeta: {
    marginBottom: spacing.xs,
  },
  previewTitle: {
    marginBottom: spacing.md,
  },
  letterDivider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginBottom: spacing.lg,
  },
  previewBody: {
    color: colors.inkPrimary,
  },
  authNotice: {
    marginTop: spacing.md,
    padding: spacing.md,
  },
  authNoticeTitle: {
    fontSize: 15,
    marginBottom: 4,
  },
  submitErrorBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.terracottaSoft,
    borderColor: '#E8C5BE',
  },
  previewActions: {
    marginTop: spacing.xl,
    gap: spacing.xs,
  },
});
