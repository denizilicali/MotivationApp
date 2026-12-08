import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from '@/lib/haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CapsuleSeal } from '@/components/CapsuleSeal';
import { MediaGallery } from '@/components/MediaGallery';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorStateView, LoadingView } from '@/components/ui/StateView';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { interpolate } from '@/i18n';
import { formatDisplayDate, formatDisplayDateTime } from '@/lib/validation';
import {
  CapsuleServiceError,
  deleteCapsule,
  listUserCapsules,
  openCapsule,
} from '@/services/capsuleService';
import { listCapsuleMedia, removeCapsuleMediaFiles } from '@/services/mediaService';
import { colors, spacing } from '@/theme';
import { CapsuleMedia, CapsuleSummary, OpenedCapsule } from '@/types/models';

export default function CapsuleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { preferences, t } = usePreferences();

  const [summary, setSummary] = useState<CapsuleSummary | null>(null);
  const [openedData, setOpenedData] = useState<OpenedCapsule | null>(null);
  const [media, setMedia] = useState<CapsuleMedia[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOpening, setIsOpening] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const revealOpacity = useRef(new Animated.Value(0)).current;

  const loadCapsule = useCallback(async () => {
    if (!id || !isAuthenticated) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { capsules } = await listUserCapsules();
      const found = capsules.find((c) => c.id === id) ?? null;

      if (!found) {
        setSummary(null);
        setOpenedData(null);
        setError(t.capsuleDetail.notFound);
        return;
      }

      setSummary(found);

      // If already opened previously, fetch its preserved content immediately (CAP-08)
      if (found.status === 'opened') {
        const opened = await openCapsule(found.id);
        setOpenedData(opened);
        revealOpacity.setValue(1);
        void listCapsuleMedia(found.id).then(setMedia);
      } else {
        setOpenedData(null);
      }
    } catch (err) {
      if (err instanceof CapsuleServiceError) {
        setError(err.message);
      } else {
        setError(t.capsuleDetail.loadError);
      }
    } finally {
      setIsLoading(false);
    }
  }, [id, isAuthenticated, t.capsuleDetail.loadError, t.capsuleDetail.notFound, revealOpacity]);

  useEffect(() => {
    void loadCapsule();
  }, [loadCapsule]);

  const handleOpenCapsule = async () => {
    if (!summary) return;
    setIsOpening(true);
    setError(null);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const opened = await openCapsule(summary.id);
      setOpenedData(opened);
      void listCapsuleMedia(summary.id).then(setMedia);
      setSummary({
        ...summary,
        openedAt: opened.openedAt,
        status: 'opened',
      });
      revealOpacity.setValue(0);
      Animated.timing(revealOpacity, {
        toValue: 1,
        duration: 550,
        useNativeDriver: true,
      }).start();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      if (err instanceof CapsuleServiceError) {
        setError(err.message);
      } else {
        setError(t.capsuleDetail.loadError);
      }
    } finally {
      setIsOpening(false);
    }
  };

  const handleDelete = async () => {
    if (!summary) return;
    setIsDeleting(true);
    try {
      await removeCapsuleMediaFiles(summary.id);
      await deleteCapsule(summary.id);
      setShowDeleteConfirm(false);
      router.replace('/(tabs)/capsules');
    } catch {
      setShowDeleteConfirm(false);
      setError(t.capsuleDetail.loadError);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.back}
          onPress={() => router.back()}
          style={styles.iconBtn}
        >
          <Ionicons name="arrow-back" size={20} color={colors.inkPrimary} />
        </Pressable>

        {summary ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.capsuleDetail.deleteButton}
            onPress={() => setShowDeleteConfirm(true)}
            style={styles.iconBtn}
            testID="capsule-delete-trigger"
          >
            <Ionicons name="trash-outline" size={19} color={colors.terracotta} />
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {!isAuthenticated ? (
        <View style={styles.centered}>
          <ErrorStateView
            message={t.capsules.guestBody}
            retryLabel={t.common.signIn}
            onRetry={() => router.push('/auth')}
          />
        </View>
      ) : isLoading ? (
        <View style={styles.centered}>
          <LoadingView label={t.common.loading} />
        </View>
      ) : error && !summary ? (
        <View style={styles.centered}>
          <ErrorStateView
            message={error}
            retryLabel={t.common.retry}
            onRetry={() => void loadCapsule()}
          />
        </View>
      ) : summary ? (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* STATE 1: LOCKED — Content is never present or accessible (CAP-05) */}
          {summary.status === 'locked' ? (
            <View style={styles.stateCenter}>
              <CapsuleSeal state="locked" />
              <Text variant="overline" tone="accent" align="center" style={styles.eyebrow}>
                {t.capsuleDetail.lockedEyebrow}
              </Text>
              <Text variant="titleLarge" align="center" style={styles.title}>
                {summary.title}
              </Text>
              <Surface style={styles.lockedCard}>
                <Text variant="heading" align="center" style={styles.lockedHeading}>
                  {t.capsuleDetail.lockedTitle}
                </Text>
                <Text variant="body" tone="secondary" align="center" style={styles.lockedBody}>
                  {interpolate(t.capsuleDetail.lockedBody, {
                    unlockDate: formatDisplayDateTime(summary.unlockAt, preferences.language),
                  })}
                </Text>
                <Text variant="caption" tone="muted" align="center" style={styles.writtenSmall}>
                  {interpolate(t.capsuleDetail.writtenMeta, {
                    createdDate: formatDisplayDate(summary.createdAt, preferences.language),
                  })}
                </Text>
              </Surface>
            </View>
          ) : null}

          {/* STATE 2: READY TO OPEN — Meaningful seal-breaking interaction (CAP-07) */}
          {summary.status === 'ready' && !openedData ? (
            <View style={styles.stateCenter}>
              <CapsuleSeal state={isOpening ? 'opening' : 'ready'} />
              <Text variant="overline" tone="sage" align="center" style={styles.eyebrow}>
                {t.capsuleDetail.readyEyebrow}
              </Text>
              <Text variant="titleLarge" align="center" style={styles.title}>
                {summary.title}
              </Text>
              <Text variant="body" tone="secondary" align="center" style={styles.readySubtitle}>
                {interpolate(t.capsuleDetail.readySubtitle, {
                  createdDate: formatDisplayDate(summary.createdAt, preferences.language),
                })}
              </Text>

              {error ? (
                <Text variant="caption" tone="danger" align="center" style={styles.inlineError}>
                  {error}
                </Text>
              ) : null}

              <View style={styles.openBtnWrap}>
                <Button
                  label={t.capsuleDetail.openButton}
                  loading={isOpening}
                  onPress={() => void handleOpenCapsule()}
                  testID="open-capsule-button"
                />
              </View>
            </View>
          ) : null}

          {/* STATE 3: OPENED — Editorial letter display preserved for future reading (CAP-08) */}
          {openedData ? (
            <Animated.View style={{ opacity: revealOpacity }}>
              <Text variant="overline" tone="accent" style={styles.eyebrow}>
                {t.capsuleDetail.openedEyebrow}
              </Text>
              <Text variant="titleLarge" style={styles.openedTitle}>
                {openedData.title}
              </Text>

              <View style={styles.metaRow}>
                <Text variant="caption" tone="muted">
                  {interpolate(t.capsuleDetail.writtenMeta, {
                    createdDate: formatDisplayDate(openedData.createdAt, preferences.language),
                  })}
                </Text>
                {openedData.openedAt ? (
                  <Text variant="caption" tone="muted">
                    {interpolate(t.capsuleDetail.openedMeta, {
                      openedDate: formatDisplayDate(openedData.openedAt, preferences.language),
                    })}
                  </Text>
                ) : null}
              </View>

              <Surface elevated style={styles.letterCard}>
                <Text variant="letterBody" testID="opened-capsule-content">
                  {openedData.content}
                </Text>
              </Surface>

              <MediaGallery media={media} />

              <Text variant="caption" tone="muted" align="center" style={styles.keepNote}>
                {t.capsuleDetail.keepReadingNote}
              </Text>
            </Animated.View>
          ) : null}
        </ScrollView>
      ) : null}

      <ConfirmDialog
        visible={showDeleteConfirm}
        title={t.capsuleDetail.deleteConfirmTitle}
        body={t.capsuleDetail.deleteConfirmBody}
        confirmLabel={t.capsuleDetail.deleteConfirmAction}
        cancelLabel={t.common.cancel}
        destructive
        loading={isDeleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setShowDeleteConfirm(false)}
      />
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  iconBtn: {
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
  centered: {
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  stateCenter: {
    paddingTop: spacing.xl,
    alignItems: 'center',
  },
  eyebrow: {
    marginBottom: spacing.xs,
  },
  title: {
    marginBottom: spacing.md,
  },
  lockedCard: {
    width: '100%',
    marginTop: spacing.md,
  },
  lockedHeading: {
    marginBottom: spacing.xs,
  },
  lockedBody: {
    lineHeight: 23,
  },
  writtenSmall: {
    marginTop: spacing.md,
  },
  readySubtitle: {
    marginBottom: spacing.xl,
  },
  inlineError: {
    marginBottom: spacing.md,
  },
  openBtnWrap: {
    width: '100%',
    maxWidth: 320,
  },
  openedTitle: {
    marginBottom: spacing.sm,
  },
  metaRow: {
    gap: 2,
    marginBottom: spacing.lg,
  },
  letterCard: {
    padding: spacing.xl,
    borderRadius: 24,
    borderColor: colors.goldSoft,
    backgroundColor: '#FFFDF9',
  },
  keepNote: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.md,
  },
});
