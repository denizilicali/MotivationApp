import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/Text';
import { PendingMedia } from '@/types/models';
import { colors, radii, spacing } from '@/theme';

interface MediaPickerProps {
  items: PendingMedia[];
  maxItems: number;
  isPremium: boolean;
  label: string;
  addLabel: string;
  premiumLabel: string;
  helper: string;
  removeLabel: string;
  error?: string | null;
  onAdd: () => void;
  onRemove: (index: number) => void;
}

/** Attachment strip for the create-capsule screen. Non-premium users see a locked "add" tile. */
export function MediaPicker({
  items,
  maxItems,
  isPremium,
  label,
  addLabel,
  premiumLabel,
  helper,
  removeLabel,
  error,
  onAdd,
  onRemove,
}: MediaPickerProps) {
  const canAddMore = items.length < maxItems;
  return (
    <View>
      <Text variant="overline" tone="secondary" style={styles.label}>
        {label}
      </Text>
      <View style={styles.row}>
        {items.map((item, index) => (
          <View key={`${item.uri}-${index}`} style={styles.tile} testID="media-tile">
            {item.kind === 'image' ? (
              <Image source={{ uri: item.uri }} style={styles.thumb} />
            ) : (
              <View style={[styles.thumb, styles.videoThumb]}>
                <Ionicons name="videocam" size={24} color={colors.inkInverse} />
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={removeLabel}
              onPress={() => onRemove(index)}
              style={styles.removeBtn}
              hitSlop={8}
              testID="media-remove"
            >
              <Ionicons name="close" size={14} color={colors.inkInverse} />
            </Pressable>
          </View>
        ))}
        {canAddMore ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPremium ? addLabel : premiumLabel}
            onPress={onAdd}
            style={[styles.tile, styles.addTile]}
            testID="media-add-button"
          >
            <Ionicons
              name={isPremium ? 'add' : 'lock-closed-outline'}
              size={22}
              color={colors.accent}
            />
            <Text variant="caption" tone="accent" align="center" style={styles.addText}>
              {isPremium ? addLabel : premiumLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Text variant="caption" tone="muted" style={styles.helper}>
        {helper}
      </Text>
      {error ? (
        <Text variant="caption" tone="danger" style={styles.helper} testID="media-error">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const SIZE = 84;

const styles = StyleSheet.create({
  label: { marginBottom: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tile: { width: SIZE, height: SIZE, borderRadius: radii.md, overflow: 'visible' },
  thumb: { width: SIZE, height: SIZE, borderRadius: radii.md, backgroundColor: colors.surfaceMuted },
  videoThumb: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.inkPrimary },
  removeBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.inkPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTile: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  addText: { marginTop: 2, fontSize: 10 },
  helper: { marginTop: spacing.xs },
});
