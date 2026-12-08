import React from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { colors, radii, spacing, typography } from '@/theme';
import { Text } from './Text';

export interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  helperText?: string;
  characterCount?: { current: number; max: number };
}

export function TextField({
  label,
  error,
  helperText,
  characterCount,
  multiline,
  style,
  ...rest
}: TextFieldProps) {
  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text variant="overline" tone="secondary">
          {label}
        </Text>
        {characterCount ? (
          <Text variant="caption" tone="muted">
            {characterCount.current}/{characterCount.max}
          </Text>
        ) : null}
      </View>

      <TextInput
        placeholderTextColor={colors.inkMuted}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          multiline && styles.multiline,
          error ? styles.inputError : undefined,
          style,
        ]}
        {...rest}
      />

      {error ? (
        <Text variant="caption" tone="danger" style={styles.meta}>
          {error}
        </Text>
      ) : helperText ? (
        <Text variant="caption" tone="muted" style={styles.meta}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  input: {
    ...typography.body,
    color: colors.inkPrimary,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 48,
  },
  multiline: {
    ...typography.letterBody,
    minHeight: 190,
    paddingTop: spacing.md,
  },
  inputError: {
    borderColor: colors.terracotta,
  },
  meta: {
    marginTop: spacing.xs,
  },
});
