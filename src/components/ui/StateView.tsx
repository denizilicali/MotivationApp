import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '@/theme';
import { Button } from './Button';
import { Text } from './Text';

export function LoadingView({ label }: { label?: string }) {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="small" color={colors.accent} />
      {label ? (
        <Text variant="caption" tone="muted" style={styles.loadingLabel}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

export function EmptyStateView({
  icon,
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={24} color={colors.accent} />
      </View>
      <Text variant="titleMedium" align="center" style={styles.title}>
        {title}
      </Text>
      <Text variant="body" tone="secondary" align="center" style={styles.body}>
        {body}
      </Text>
      {actionLabel && onAction ? (
        <View style={styles.actionWrap}>
          <Button label={actionLabel} onPress={onAction} size="md" fullWidth={false} />
        </View>
      ) : null}
    </View>
  );
}

export function ErrorStateView({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.container}>
      <View style={[styles.iconCircle, styles.errorCircle]}>
        <Ionicons name="alert-circle-outline" size={24} color={colors.terracotta} />
      </View>
      <Text variant="body" tone="secondary" align="center" style={styles.body}>
        {message}
      </Text>
      <View style={styles.actionWrap}>
        <Button
          label={retryLabel}
          variant="secondary"
          size="md"
          fullWidth={false}
          onPress={onRetry}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  errorCircle: {
    backgroundColor: colors.terracottaSoft,
  },
  loadingLabel: {
    marginTop: spacing.sm,
  },
  title: {
    marginBottom: spacing.xs,
  },
  body: {
    maxWidth: 300,
    lineHeight: 22,
  },
  actionWrap: {
    marginTop: spacing.lg,
  },
});
