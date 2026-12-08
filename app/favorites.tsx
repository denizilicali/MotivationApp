import React from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { EmptyStateView } from '@/components/ui/StateView';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { usePreferences } from '@/context/PreferencesContext';
import { useDailyQuote } from '@/hooks/useDailyQuote';
import { shareQuote } from '@/services/quoteService';
import { colors, spacing } from '@/theme';

export default function FavoritesScreen() {
  const router = useRouter();
  const { t } = usePreferences();
  const { favoriteQuotes, toggleFavorite } = useDailyQuote();

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.back}
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={20} color={colors.inkPrimary} />
        </Pressable>
        <Text variant="heading">{t.favorites.title}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <FlatList
        data={favoriteQuotes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <EmptyStateView
            icon="heart-outline"
            title={t.favorites.emptyTitle}
            body={t.favorites.emptyBody}
          />
        }
        renderItem={({ item }) => (
          <Surface style={styles.card}>
            <Text variant="letterBody" style={styles.quoteText}>
              “{item.text}”
            </Text>
            {item.author ? (
              <Text variant="caption" tone="secondary" style={styles.authorText}>
                — {item.author}
              </Text>
            ) : null}
            <View style={styles.cardFooter}>
              <Pressable
                style={styles.footerAction}
                onPress={() => void shareQuote(item)}
              >
                <Ionicons name="share-outline" size={16} color={colors.inkSecondary} />
                <Text variant="caption" tone="secondary" style={styles.actionText}>
                  {t.home.share}
                </Text>
              </Pressable>

              <Pressable
                style={styles.footerAction}
                onPress={() => void toggleFavorite(item.id)}
              >
                <Ionicons name="heart" size={16} color={colors.accent} />
                <Text variant="caption" tone="accent" style={styles.actionText}>
                  {t.favorites.remove}
                </Text>
              </Pressable>
            </View>
          </Surface>
        )}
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
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  card: {
    marginBottom: spacing.md,
  },
  quoteText: {
    marginBottom: spacing.xs,
  },
  authorText: {
    marginBottom: spacing.md,
    fontWeight: '500',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
  },
  footerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  actionText: {
    marginLeft: 5,
    fontWeight: '500',
  },
});
