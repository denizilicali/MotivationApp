import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { usePreferences } from '@/context/PreferencesContext';
import { colors, spacing } from '@/theme';

export default function PrivacyPolicyScreen() {
  const router = useRouter();
  const { t } = usePreferences();

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.back}
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={20} color={colors.inkPrimary} />
        </Pressable>
        <Text variant="heading">{t.privacy.title}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="body" tone="secondary" style={styles.intro}>
          {t.privacy.intro}
        </Text>

        {t.privacy.sections.map((section) => (
          <Surface key={section.heading} style={styles.sectionCard}>
            <Text variant="heading" style={styles.sectionHeading}>
              {section.heading}
            </Text>
            <Text variant="body" tone="secondary" style={styles.sectionBody}>
              {section.body}
            </Text>
          </Surface>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  intro: {
    lineHeight: 24,
    marginBottom: spacing.lg,
  },
  sectionCard: {
    marginBottom: spacing.md,
  },
  sectionHeading: {
    marginBottom: spacing.xs,
    fontSize: 16,
  },
  sectionBody: {
    lineHeight: 23,
  },
});
