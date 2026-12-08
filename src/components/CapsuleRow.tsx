import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/components/ui/Badge';
import { Text } from '@/components/ui/Text';
import { formatDisplayDate, formatDisplayDateTime } from '@/lib/validation';
import { colors, radii, spacing } from '@/theme';
import { CapsuleSummary, SupportedLanguage } from '@/types/models';

export interface CapsuleRowProps {
  capsule: CapsuleSummary;
  language: SupportedLanguage;
  labels: {
    statusReady: string;
    statusLocked: string;
    statusOpened: string;
    writtenOn: string;
    unlocksOn: string;
    unlockedOn: string;
    openedOn: string;
    lockedHint: string;
  };
  onPress: (capsule: CapsuleSummary) => void;
}

export function CapsuleRow({ capsule, language, labels, onPress }: CapsuleRowProps) {
  const statusLabel =
    capsule.status === 'ready'
      ? labels.statusReady
      : capsule.status === 'opened'
      ? labels.statusOpened
      : labels.statusLocked;

  const iconName: keyof typeof Ionicons.glyphMap =
    capsule.status === 'ready'
      ? 'mail-unread-outline'
      : capsule.status === 'opened'
      ? 'mail-open-outline'
      : 'lock-closed-outline';

  const iconColor =
    capsule.status === 'ready'
      ? colors.sage
      : capsule.status === 'opened'
      ? colors.inkMuted
      : colors.accent;

  const dateLine =
    capsule.status === 'locked'
      ? `${labels.unlocksOn} ${formatDisplayDateTime(capsule.unlockAt, language)}`
      : capsule.status === 'opened' && capsule.openedAt
      ? `${labels.openedOn} ${formatDisplayDate(capsule.openedAt, language)}`
      : `${labels.unlockedOn} ${formatDisplayDateTime(capsule.unlockAt, language)}`;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(capsule)}
      testID={`capsule-row-${capsule.id}`}
      style={({ pressed }) => [
        styles.row,
        capsule.status === 'ready' && styles.rowReady,
        pressed && styles.rowPressed,
      ]}
    >
      <View
        style={[
          styles.iconBox,
          capsule.status === 'ready' && styles.iconBoxReady,
          capsule.status === 'opened' && styles.iconBoxOpened,
        ]}
      >
        <Ionicons name={iconName} size={20} color={iconColor} />
      </View>

      <View style={styles.body}>
        <View style={styles.topLine}>
          <Text variant="heading" numberOfLines={1} style={styles.title}>
            {capsule.title}
          </Text>
          <Badge label={statusLabel} tone={capsule.status} />
        </View>

        <Text variant="caption" tone="secondary" style={styles.dateText}>
          {dateLine}
        </Text>

        <Text variant="caption" tone="muted" style={styles.metaText}>
          {labels.writtenOn} {formatDisplayDate(capsule.createdAt, language)}
          {capsule.status === 'locked' ? ` · ${labels.lockedHint}` : ''}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={16} color={colors.inkMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowReady: {
    borderColor: '#C5D8CD',
    backgroundColor: '#FBFCFB',
  },
  rowPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  iconBoxReady: {
    backgroundColor: colors.sageSoft,
  },
  iconBoxOpened: {
    backgroundColor: colors.surfaceSubtle,
  },
  body: {
    flex: 1,
    marginRight: spacing.xs,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginBottom: 4,
  },
  title: {
    flex: 1,
    fontSize: 16,
  },
  dateText: {
    marginBottom: 2,
  },
  metaText: {
    fontSize: 12,
  },
});
