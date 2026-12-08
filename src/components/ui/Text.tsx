import React from 'react';
import { Text as RNText, TextProps as RNTextProps } from 'react-native';
import { colors, typography } from '@/theme';

export type TextVariant = keyof typeof typography;
export type TextTone = 'primary' | 'secondary' | 'muted' | 'inverse' | 'accent' | 'sage' | 'danger';

const TONE_COLORS: Record<TextTone, string> = {
  primary: colors.inkPrimary,
  secondary: colors.inkSecondary,
  muted: colors.inkMuted,
  inverse: colors.inkInverse,
  accent: colors.accent,
  sage: colors.sage,
  danger: colors.terracotta,
};

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  tone?: TextTone;
  align?: 'left' | 'center' | 'right';
}

export function Text({
  variant = 'body',
  tone = 'primary',
  align,
  style,
  ...props
}: TextProps) {
  return (
    <RNText
      style={[
        typography[variant],
        { color: TONE_COLORS[tone] },
        align ? { textAlign: align } : undefined,
        style,
      ]}
      {...props}
    />
  );
}
