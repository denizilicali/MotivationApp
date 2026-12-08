import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from '@/lib/haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from '@/components/ui/Text';
import { colors, fonts, gradients, radii, shadows, spacing } from '@/theme';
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
      <LinearGradient
        colors={gradients.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <LinearGradient
        colors={gradients.heroGlow}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.2, y: 0.7 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Text style={styles.ornament} accessibilityElementsHidden importantForAccessibility="no">
        “
      </Text>

      <View style={styles.headerRow}>
        <View style={styles.eyebrowWrap}>
          <View style={styles.eyebrowDot} />
          <Text variant="overline" style={styles.eyebrow}>
            {eyebrow}
          </Text>
        </View>
        <Text variant="caption" style={styles.date}>
          {dateLabel}
        </Text>
      </View>

      <Text variant="quoteDisplay" style={styles.quoteText} testID="daily-quote-text">
        {quote.text}
      </Text>

      {quote.author ? (
        <View style={styles.authorRow}>
          <View style={styles.authorRule} />
          <Text variant="bodyMedium" style={styles.authorText} testID="daily-quote-author">
            {quote.author}
          </Text>
        </View>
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
            size={17}
            color={isFavorite ? colors.night : colors.goldSoft}
          />
          <Text
            variant="caption"
            style={[styles.actionLabel, isFavorite && styles.actionLabelActive]}
          >
            {isFavorite ? favoritedLabel : favoriteLabel}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shareLabel}
          onPress={handleShare}
          testID="share-quote-button"
          style={({ pressed }) => [styles.actionButton, pressed && styles.actionButtonPressed]}
        >
          <Ionicons name="share-outline" size={17} color={colors.goldSoft} />
          <Text variant="caption" style={styles.actionLabel}>
            {shareLabel}
          </Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.night,
    borderRadius: 28,
    padding: spacing.xl,
    overflow: 'hidden',
    ...shadows.lifted,
  },
  ornament: {
    position: 'absolute',
    bottom: -62,
    right: 14,
    fontFamily: fonts.serif,
    fontSize: 150,
    lineHeight: 170,
    color: colors.gold,
    opacity: 0.12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  eyebrowWrap: { flexDirection: 'row', alignItems: 'center' },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.gold,
    marginRight: 8,
  },
  eyebrow: { color: colors.gold },
  date: { color: 'rgba(251,248,242,0.55)' },
  quoteText: {
    color: colors.inkInverse,
    marginBottom: spacing.lg,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  authorRule: {
    width: 28,
    height: 1,
    backgroundColor: colors.gold,
    marginRight: spacing.sm,
  },
  authorText: {
    color: colors.goldSoft,
    letterSpacing: 0.3,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(230,211,174,0.28)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  actionButtonActive: {
    borderColor: colors.gold,
    backgroundColor: colors.gold,
  },
  actionButtonPressed: { opacity: 0.75 },
  actionLabel: {
    marginLeft: 7,
    color: colors.goldSoft,
    fontFamily: fonts.sansMedium,
  },
  actionLabelActive: { color: colors.night },
});
