import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Text } from '@/components/ui/Text';
import { colors, radii, shadows, spacing } from '@/theme';
import { Quote } from '@/types/models';

export interface QuoteCardProps {
  eyebrow: string;
  dateLabel: string;
  quote: Quote;
  isFavorite: boolean;
  favoriteLabel: string;
  favoritedLabel: string;
  shareLabel: string;
  onToggleFavorite: () => void;
  onShare: () => void;
}

export function QuoteCard({
  eyebrow,
  dateLabel,
  quote,
  isFavorite,
  favoriteLabel,
  favoritedLabel,
  shareLabel,
  onToggleFavorite,
  onShare,
}: QuoteCardProps) {
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fadeAnim.setValue(0.35);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 420,
      useNativeDriver: true,
    }).start();
  }, [quote.id, fadeAnim]);

  const handleFavorite = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onToggleFavorite();
  };

  const handleShare = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onShare();
  };

  return (
    <Animated.View style={[styles.card, { opacity: fadeAnim }]}>
      <View style={styles.headerRow}>
        <Text variant="overline" tone="accent">
          {eyebrow}
        </Text>
        <Text variant="caption" tone="muted">
          {dateLabel}
        </Text>
      </View>

      <View style={styles.divider} />

      <Text variant="quoteDisplay" style={styles.quoteText} testID="daily-quote-text">
        “{quote.text}”
      </Text>

      {quote.author ? (
        <Text
          variant="bodyMedium"
          tone="secondary"
          style={styles.authorText}
          testID="daily-quote-author"
        >
          — {quote.author}
        </Text>
      ) : null}

      <View style={styles.actionsRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isFavorite ? favoritedLabel : favoriteLabel}
          onPress={handleFavorite}
          testID="favorite-quote-button"
          style={({ pressed }) => [
            styles.actionButton,
            isFavorite && styles.actionButtonActive,
            pressed && styles.actionButtonPressed,
          ]}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={18}
            color={isFavorite ? colors.accent : colors.inkSecondary}
          />
          <Text
            variant="caption"
            tone={isFavorite ? 'accent' : 'secondary'}
            style={styles.actionLabel}
          >
            {isFavorite ? favoritedLabel : favoriteLabel}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shareLabel}
          onPress={handleShare}
          testID="share-quote-button"
          style={({ pressed }) => [
            styles.actionButton,
            pressed && styles.actionButtonPressed,
          ]}
        >
          <Ionicons name="share-outline" size={18} color={colors.inkSecondary} />
          <Text variant="caption" tone="secondary" style={styles.actionLabel}>
            {shareLabel}
          </Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.xl,
    ...shadows.subtle,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: spacing.lg,
  },
  quoteText: {
    marginBottom: spacing.md,
  },
  authorText: {
    marginBottom: spacing.xl,
    letterSpacing: 0.2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  actionButtonActive: {
    borderColor: '#DCCAB1',
    backgroundColor: colors.accentSoft,
  },
  actionButtonPressed: {
    opacity: 0.75,
  },
  actionLabel: {
    marginLeft: 6,
    fontWeight: '500',
  },
});
