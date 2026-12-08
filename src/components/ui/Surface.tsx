import React from 'react';
import { StyleSheet, View, ViewProps } from 'react-native';
import { colors, radii, shadows, spacing } from '@/theme';

export interface SurfaceProps extends ViewProps {
  tone?: 'default' | 'subtle' | 'accent' | 'sage';
  padded?: boolean;
  elevated?: boolean;
}

export function Surface({
  tone = 'default',
  padded = true,
  elevated = false,
  style,
  children,
  ...rest
}: SurfaceProps) {
  return (
    <View
      style={[
        styles.base,
        styles[tone],
        padded && styles.padded,
        elevated && shadows.subtle,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  default: {
    backgroundColor: colors.surface,
  },
  subtle: {
    backgroundColor: colors.surfaceSubtle,
    borderColor: 'transparent',
  },
  accent: {
    backgroundColor: colors.accentSoft,
    borderColor: '#E5D8C5',
  },
  sage: {
    backgroundColor: colors.sageSoft,
    borderColor: '#D4E2DA',
  },
  padded: {
    padding: spacing.lg,
  },
});
