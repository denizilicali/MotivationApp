import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '@/theme';
import { Text } from './Text';

export type BadgeTone = 'locked' | 'ready' | 'opened' | 'neutral';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  return (
    <View style={[styles.badge, styles[tone]]}>
      <View style={[styles.dot, styles[`${tone}Dot`]]} />
      <Text
        variant="caption"
        tone={tone === 'ready' ? 'sage' : tone === 'locked' ? 'accent' : 'secondary'}
        style={styles.text}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  locked: {
    backgroundColor: colors.accentSoft,
  },
  ready: {
    backgroundColor: colors.sageSoft,
  },
  opened: {
    backgroundColor: colors.surfaceSubtle,
  },
  neutral: {
    backgroundColor: colors.surfaceSubtle,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  lockedDot: {
    backgroundColor: colors.accent,
  },
  readyDot: {
    backgroundColor: colors.sage,
  },
  openedDot: {
    backgroundColor: colors.inkMuted,
  },
  neutralDot: {
    backgroundColor: colors.inkMuted,
  },
  text: {
    fontWeight: '500',
    fontSize: 12,
  },
});
