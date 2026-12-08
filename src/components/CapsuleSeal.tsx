import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/theme';

export function CapsuleSeal({
  state,
}: {
  state: 'locked' | 'ready' | 'opening' | 'opened';
}) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (state === 'ready') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.06, duration: 1400, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }

    if (state === 'opening') {
      Animated.timing(pulse, { toValue: 1.25, duration: 320, useNativeDriver: true }).start();
    } else {
      pulse.setValue(1);
    }
  }, [state, pulse]);

  const isReady = state === 'ready' || state === 'opening';
  const iconName: keyof typeof Ionicons.glyphMap =
    state === 'opened'
      ? 'mail-open-outline'
      : isReady
      ? 'sparkles-outline'
      : 'lock-closed-outline';

  return (
    <View style={styles.wrapper}>
      <Animated.View
        style={[
          styles.outerRing,
          isReady && styles.outerRingReady,
          { transform: [{ scale: pulse }] },
        ]}
      >
        <View style={[styles.innerSeal, isReady && styles.innerSealReady]}>
          <Ionicons
            name={iconName}
            size={32}
            color={isReady ? colors.sage : colors.accent}
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  outerRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerRingReady: {
    backgroundColor: colors.sageSoft,
  },
  innerSeal: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: '#DFD2BE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerSealReady: {
    borderColor: '#B8D1C4',
  },
});
