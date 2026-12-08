import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CapsuleRow } from '@/components/CapsuleRow';
import { Button } from '@/components/ui/Button';
import { EmptyStateView, ErrorStateView, LoadingView } from '@/components/ui/StateView';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useCapsules } from '@/hooks/useCapsules';
import { colors, radii, spacing } from '@/theme';
import { CapsuleSummary } from '@/types/models';

type FilterTab = 'all' | 'ready' | 'locked' | 'opened';

export default function CapsulesScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { preferences, t } = usePreferences();
  const {
    capsules,
    readyCapsules,
    lockedCapsules,
    openedCapsules,
    isLoading,
    isRefreshing,
    error,
    refresh,
    reload,
  } = useCapsules();

  const [filter, setFilter] = useState<FilterTab>('all');

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) {
        void refresh();
      }
    }, [isAuthenticated, refresh])
  );

  const rowLabels = useMemo(
    () => ({
      statusReady: t.capsules.statusReady,
      statusLocked: t.capsules.statusLocked,
      statusOpened: t.capsules.statusOpened,
      writtenOn: t.capsules.writtenOn,
      unlocksOn: t.capsules.unlocksOn,
      unlockedOn: t.capsules.unlockedOn,
      openedOn: t.capsules.openedOn,
      lockedHint: t.capsules.lockedHint,
    }),
    [t]
  );

  const handleOpenCapsule = (capsule: CapsuleSummary) => {
    router.push(`/capsule/${capsule.id}`);
  };

  const renderSection = (heading: string, items: CapsuleSummary[]) => {
    if (items.length === 0) return null;
    return (
      <View style={styles.section}>
        <Text variant="overline" tone="secondary" style={styles.sectionHeading}>
          {heading} ({items.length})
        </Text>
        {items.map((capsule) => (
          <CapsuleRow
            key={capsule.id}
            capsule={capsule}
            language={preferences.language}
            labels={rowLabels}
            onPress={handleOpenCapsule}
          />
        ))}
      </View>
    );
  };

  const filterItems: Array<{ key: FilterTab; label: string; count: number }> = [
    { key: 'all', label: t.capsules.filterAll, count: capsules.length },
    { key: 'ready', label: t.capsules.filterReady, count: readyCapsules.length },
    { key: 'locked', label: t.capsules.filterLocked, count: lockedCapsules.length },
    { key: 'opened', label: t.capsules.filterOpened, count: openedCapsules.length },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text variant="titleLarge">{t.capsules.title}</Text>
        <Button
          label={t.capsules.newCapsule}
          size="sm"
          fullWidth={false}
          icon={<Ionicons name="add" size={16} color={colors.inkInverse} />}
          onPress={() => router.push('/capsule/create')}
          testID="capsules-new-button"
        />
      </View>

      {!isAuthenticated ? (
        <View style={styles.centeredWrap}>
          <EmptyStateView
            icon="lock-closed-outline"
            title={t.capsules.guestTitle}
            body={t.capsules.guestBody}
            actionLabel={t.capsules.guestCta}
            onAction={() => router.push('/auth')}
          />
        </View>
      ) : isLoading && capsules.length === 0 ? (
        <View style={styles.centeredWrap}>
          <LoadingView label={t.common.loading} />
        </View>
      ) : error && capsules.length === 0 ? (
        <View style={styles.centeredWrap}>
          <ErrorStateView
            message={t.capsules.errorLoad}
            retryLabel={t.common.retry}
            onRetry={() => void reload()}
          />
        </View>
      ) : (
        <>
          {capsules.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterBar}
              style={styles.filterScroll}
            >
              {filterItems.map((item) => {
                const active = filter === item.key;
                return (
                  <Pressable
                    key={item.key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => setFilter(item.key)}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                  >
                    <Text
                      variant="caption"
                      tone={active ? 'inverse' : 'secondary'}
                      style={styles.filterText}
                    >
                      {item.label} · {item.count}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          <ScrollView
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => void refresh()}
                tintColor={colors.accent}
              />
            }
          >
            {capsules.length === 0 ? (
              <EmptyStateView
                icon="hourglass-outline"
                title={t.capsules.emptyTitle}
                body={t.capsules.emptyBody}
                actionLabel={t.capsules.emptyCta}
                onAction={() => router.push('/capsule/create')}
              />
            ) : (
              <>
                {(filter === 'all' || filter === 'ready') &&
                  renderSection(t.capsules.sectionReady, readyCapsules)}
                {(filter === 'all' || filter === 'locked') &&
                  renderSection(t.capsules.sectionLocked, lockedCapsules)}
                {(filter === 'all' || filter === 'opened') &&
                  renderSection(t.capsules.sectionOpened, openedCapsules)}

                {((filter === 'ready' && readyCapsules.length === 0) ||
                  (filter === 'locked' && lockedCapsules.length === 0) ||
                  (filter === 'opened' && openedCapsules.length === 0)) && (
                  <EmptyStateView
                    icon="hourglass-outline"
                    title={t.capsules.emptyTitle}
                    body={t.capsules.emptyBody}
                    actionLabel={t.capsules.emptyCta}
                    onAction={() => router.push('/capsule/create')}
                  />
                )}
              </>
            )}
          </ScrollView>
        </>
      )}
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
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  centeredWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  filterScroll: {
    flexGrow: 0,
    marginBottom: spacing.xs,
  },
  filterBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  filterPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillActive: {
    backgroundColor: colors.inkPrimary,
    borderColor: colors.inkPrimary,
  },
  filterText: {
    fontWeight: '500',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionHeading: {
    marginBottom: spacing.sm,
  },
});
