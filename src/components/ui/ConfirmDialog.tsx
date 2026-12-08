import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, shadows, spacing } from '@/theme';
import { Button } from './Button';
import { Text } from './Text';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel,
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={loading ? undefined : onCancel}
    >
      <Pressable
        style={styles.backdrop}
        onPress={loading ? undefined : onCancel}
        accessibilityRole="button"
        accessibilityLabel={cancelLabel}
      >
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <Text variant="titleMedium" style={styles.title}>
            {title}
          </Text>
          <Text variant="body" tone="secondary" style={styles.body}>
            {body}
          </Text>

          <View style={styles.actions}>
            <Button
              label={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              loading={loading}
            />
            <Button
              label={cancelLabel}
              variant="ghost"
              onPress={onCancel}
              disabled={loading}
              style={styles.cancelButton}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    ...shadows.lifted,
  },
  title: {
    marginBottom: spacing.sm,
  },
  body: {
    marginBottom: spacing.lg,
    lineHeight: 22,
  },
  actions: {
    gap: spacing.xs,
  },
  cancelButton: {
    marginTop: spacing.xxs,
  },
});
