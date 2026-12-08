import React, { useCallback } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CapsuleRow } from '@/components/CapsuleRow';
import { QuoteCard } from '@/components/QuoteCard';
import { Button } from '@/components/ui/Button';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { usePurchases } from '@/context/PurchasesContext';
import { useCapsules } from '@/hooks/useCapsules';
import { useDailyQuote } from '@/hooks/useDailyQuote';
import { canSaveFavorite } from '@/services/purchaseService';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';

export default function HomeScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { preferences, t } = usePreferences();
  const { isPremium } = usePurchases();
  const {
    dailyQuote,
    favoriteIds,
    isFavorite,
    toggleFavorite,
    shareTodayQuote,
  } = useDailyQuote();
  const {
    readyCapsules,
    lockedCapsules,
    isRefreshing,
    refresh,
  } = useCapsules();

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) {
        void refresh();
      }
    }, [isAuthenticated, refresh])
  );

  const todayFormatted = new Intl.DateTimeFormat(preferences.language, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  const handleToggleFavorite = () => {
    if (!canSaveFavorite(isPremium, favoriteIds.length, isFavorite)) {
      router.push('/paywall?reason=favorites' as never);
      return;
    }
    void toggleFavorite();
  };

  const upcomingCapsules = [...readyCapsules, ...lockedCapsules].slice(0, 3);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.topBar}>
          <View style={styles.wordmark}>
            <View style={styles.wordmarkMark}>
              <Ionicons name="hourglass-outline" size={14} color={colors.gold} />
            </View>
            <Text variant="titleMedium">{t.appName}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/favorites')}
            style={styles.savedChip}
          >
            <Ionicons name="heart-outline" size={15} color={colors.accent} />
            <Text variant="caption" tone="accent" style={styles.savedChipText}>
              {t.home.savedQuotesLink} ({favoriteIds.length})
            </Text>
          </Pressable>
        </View>

        <QuoteCard
          eyebrow={t.home.eyebrow}
          dateLabel={todayFormatted}
          quote={dailyQuote}
          isFavorite={isFavorite}
          favoriteLabel={t.home.favorite}
          favoritedLabel={t.home.favorited}
          shareLabel={t.home.share}
          onToggleFavorite={handleToggleFavorite}
          onShare={() => void shareTodayQuote()}
        />

        {readyCapsules.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/capsule/${readyCapsules[0]!.id}`)}
            style={styles.readyBannerWrap}
          >
            <Surface tone="sage" style={styles.readyBanner}>
              <View style={styles.readyIcon}>
                <Ionicons name="sparkles-outline" size={20} color={colors.sage} />
              </View>
              <View style={styles.readyTextWrap}>
                <Text variant="heading" tone="sage" style={styles.readyTitle}>
                  {t.home.readyBannerTitle}
                </Text>
                <Text variant="caption" tone="secondary">
                  {t.home.readyBannerSubtitle}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.sage} />
            </Surface>
          </Pressable>
        ) : null}

        <Surface elevated style={styles.writeCard}>
          <LinearGradient
            colors={gradients.paper}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View style={styles.writeBadge}>
            <Ionicons name="create-outline" size={18} color={colors.accent} />
          </View>
          <Text variant="titleMedium" style={styles.writeTitle}>
            {t.home.writeTitle}
          </Text>
          <Text variant="body" tone="secondary" style={styles.writeSubtitle}>
            {t.home.writeSubtitle}
          </Text>
          <Button
            label={t.home.writeCta}
            icon={<Ionicons name="create-outline" size={18} color={colors.inkInverse} />}
            onPress={() => router.push('/capsule/create')}
            testID="home-create-capsule-button"
          />
          {!isAuthenticated ? (
            <Text variant="caption" tone="muted" align="center" style={styles.guestHint}>
              {t.home.guestCapsuleHint}
            </Text>
          ) : null}
        </Surface>

        <View style={styles.upcomingSection}>
          <View style={styles.sectionHeader}>
            <Text variant="overline" tone="secondary">
              {t.home.upcomingTitle}
            </Text>
            {isAuthenticated ? (
              <Pressable onPress={() => router.push('/(tabs)/capsules')}>
                <Text variant="caption" tone="accent" style={styles.viewAllText}>
                  {t.home.viewAll}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {upcomingCapsules.length > 0 ? (
            upcomingCapsules.map((capsule) => (
              <CapsuleRow
                key={capsule.id}
                capsule={capsule}
                language={preferences.language}
                labels={{
                  statusReady: t.capsules.statusReady,
                  statusLocked: t.capsules.statusLocked,
                  statusOpened: t.capsules.statusOpened,
                  writtenOn: t.capsules.writtenOn,
                  unlocksOn: t.capsules.unlocksOn,
                  unlockedOn: t.capsules.unlockedOn,
                  openedOn: t.capsules.openedOn,
                  lockedHint: t.capsules.lockedHint,
                }}
                onPress={(c) => router.push(`/capsule/${c.id}`)}
              />
            ))
          ) : (
            <Surface style={styles.emptyUpcomingCard}>
              <Text variant="body" tone="muted" align="center">
                {t.home.emptyUpcoming}
              </Text>
            </Surface>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  savedChipText: {
    marginLeft: 5,
  },
  readyBannerWrap: {
    marginTop: spacing.md,
  },
  readyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  readyIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  readyTextWrap: {
    flex: 1,
    marginRight: spacing.xs,
  },
  readyTitle: {
    fontSize: 15,
    marginBottom: 2,
  },
  writeCard: {
    marginTop: spacing.lg,
    overflow: 'hidden',
    borderRadius: 24,
    padding: spacing.lg,
    borderColor: colors.border,
  },
  writeBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordmarkMark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.night,
    alignItems: 'center',
    justifyContent: 'center',
  },
  writeTitle: {
    marginBottom: spacing.xs,
  },
  writeSubtitle: {
    marginBottom: spacing.lg,
    lineHeight: 22,
  },
  guestHint: {
    marginTop: spacing.sm,
  },
  upcomingSection: {
    marginTop: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  viewAllText: {
  },
  emptyUpcomingCard: {
    paddingVertical: spacing.lg,
  },
});
