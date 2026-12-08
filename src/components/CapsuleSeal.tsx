import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, shadows } from '@/theme';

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
        <LinearGradient
          colors={isReady ? gradients.sage : state === 'opened' ? gradients.paper : gradients.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.innerSeal}
        >
          <Ionicons
            name={iconName}
            size={34}
            color={state === 'opened' ? colors.accent : isReady ? colors.inkInverse : colors.gold}
          />
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 24,
  },
  outerRing: {
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerRingReady: {
    backgroundColor: colors.sageSoft,
    borderColor: '#B8D1C4',
  },
  innerSeal: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.lifted,
  },
});
