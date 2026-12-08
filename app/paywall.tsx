import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { PurchasesPackage } from 'react-native-purchases';
import { Button } from '@/components/ui/Button';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { usePreferences } from '@/context/PreferencesContext';
import { usePurchases } from '@/context/PurchasesContext';
import { interpolate } from '@/i18n';
import { FREE_CAPSULE_LIMIT, FREE_FAVORITES_LIMIT } from '@/services/purchaseService';
import { colors, radii, spacing } from '@/theme';

const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

const PACKAGE_ORDER: Record<string, number> = { ANNUAL: 0, MONTHLY: 1, LIFETIME: 2 };

export default function PaywallScreen() {
  const router = useRouter();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const { t } = usePreferences();
  const { isPremium, isAvailable, packages, loadOfferings, purchase, restore } = usePurchases();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLoadingPlans, setIsLoadingPlans] = useState(true);
  const [isBusy, setIsBusy] = useState(false);

  const sorted = useMemo(
    () =>
      [...packages].sort(
        (a, b) => (PACKAGE_ORDER[a.packageType] ?? 9) - (PACKAGE_ORDER[b.packageType] ?? 9)
      ),
    [packages]
  );

  const load = async () => {
    setIsLoadingPlans(true);
    await loadOfferings();
    setIsLoadingPlans(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedId && sorted[0]) setSelectedId(sorted[0].identifier);
  }, [sorted, selectedId]);

  // Close automatically once premium is active
  useEffect(() => {
    if (isPremium) router.back();
  }, [isPremium, router]);

  const periodLabel = (pkg: PurchasesPackage): string => {
    if (pkg.packageType === 'ANNUAL') return t.premium.perYear;
    if (pkg.packageType === 'MONTHLY') return t.premium.perMonth;
    if (pkg.packageType === 'LIFETIME') return t.premium.lifetime;
    return '';
  };

  const handlePurchase = async () => {
    const pkg = sorted.find((p) => p.identifier === selectedId);
    if (!pkg) return;
    setIsBusy(true);
    const result = await purchase(pkg);
    setIsBusy(false);
    if (result.ok) {
      Alert.alert(t.premium.purchaseSuccessTitle, t.premium.purchaseSuccessBody);
    } else if (!result.cancelled) {
      Alert.alert(t.premium.title, t.premium.purchaseError);
    }
  };

  const handleRestore = async () => {
    setIsBusy(true);
    const result = await restore();
    setIsBusy(false);
    if (result.ok && result.isPremium) {
      Alert.alert(t.premium.title, t.premium.restoreSuccess);
    } else if (result.ok) {
      Alert.alert(t.premium.title, t.premium.restoreNone);
    } else {
      Alert.alert(t.premium.title, result.error ?? t.premium.unavailable);
    }
  };

  const benefits = [
    t.premium.benefitCapsules,
    t.premium.benefitMedia,
    t.premium.benefitFavorites,
    t.premium.benefitSupport, t.premium.benefitFuture,
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.close}
          onPress={() => router.back()}
          style={styles.closeBtn}
          testID="paywall-close"
        >
          <Ionicons name="close" size={22} color={colors.inkPrimary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Ionicons name="hourglass-outline" size={40} color={colors.accent} />
          <Text variant="titleLarge" align="center" style={styles.title}>
            {t.premium.title}
          </Text>
          <Text variant="body" tone="secondary" align="center">
            {t.premium.subtitle}
          </Text>
        </View>

        {reason === 'limit' || reason === 'favorites' || reason === 'media' ? (
          <Surface tone="accent" style={styles.limitCard}>
            <Text variant="bodyMedium">
              {reason === 'limit'
                ? t.premium.limitTitle
                : reason === 'media'
                ? t.premium.mediaLimitTitle
                : t.premium.favoritesLimitTitle}
            </Text>
            <Text variant="caption" tone="secondary">
              {reason === 'limit'
                ? interpolate(t.premium.limitBody, { count: String(FREE_CAPSULE_LIMIT) })
                : reason === 'media'
                ? t.premium.mediaLimitBody
                : interpolate(t.premium.favoritesLimitBody, {
                    count: String(FREE_FAVORITES_LIMIT),
                  })}
            </Text>
          </Surface>
        ) : null}

        <Surface style={styles.benefits}>
          {benefits.map((benefit) => (
            <View key={benefit} style={styles.benefitRow}>
              <Ionicons name="checkmark-circle" size={20} color={colors.sage} />
              <Text variant="body" style={styles.benefitText}>
                {benefit}
              </Text>
            </View>
          ))}
        </Surface>

        {!isAvailable || (!isLoadingPlans && sorted.length === 0) ? (
          <View style={styles.centerBlock}>
            <Text variant="caption" tone="secondary" align="center">
              {t.premium.unavailable}
            </Text>
            {isAvailable ? (
              <Button label={t.premium.retry} variant="secondary" size="md" onPress={() => void load()} />
            ) : null}
          </View>
        ) : (
          <View style={styles.plans}>
            {sorted.map((pkg) => {
              const selected = pkg.identifier === selectedId;
              return (
                <Pressable
                  key={pkg.identifier}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedId(pkg.identifier)}
                  style={[styles.plan, selected && styles.planSelected]}
                  testID={`plan-${pkg.packageType}`}
                >
                  <View style={styles.planInfo}>
                    <Text variant="bodyMedium">{pkg.product.title.replace(/\s*\(.*\)$/, '')}</Text>
                    {pkg.packageType === 'ANNUAL' ? (
                      <Text variant="caption" tone="sage">
                        {t.premium.bestValue}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.planPrice}>
                    <Text variant="bodyMedium">{pkg.product.priceString}</Text>
                    <Text variant="caption" tone="secondary">
                      {periodLabel(pkg)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <Button
          label={t.premium.subscribe}
          onPress={() => void handlePurchase()}
          loading={isBusy}
          disabled={!selectedId || sorted.length === 0}
          testID="paywall-purchase"
        />
        <Button
          label={t.premium.restore}
          variant="ghost"
          size="md"
          onPress={() => void handleRestore()}
          disabled={isBusy || !isAvailable}
        />

        <Text variant="caption" tone="muted" align="center" style={styles.legal}>
          {t.premium.legalRenewal}
        </Text>
        <View style={styles.links}>
          <Pressable onPress={() => void Linking.openURL(TERMS_URL)} accessibilityRole="link">
            <Text variant="caption" tone="accent">
              {t.premium.terms}
            </Text>
          </Pressable>
          <Text variant="caption" tone="muted">
            {' · '}
          </Text>
          <Pressable onPress={() => router.push('/privacy')} accessibilityRole="link">
            <Text variant="caption" tone="accent">
              {t.premium.privacy}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.md },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: spacing.lg, gap: spacing.md },
  hero: { alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm },
  title: { marginTop: spacing.xs },
  limitCard: { gap: spacing.xxs },
  benefits: { gap: spacing.sm },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  benefitText: { flex: 1 },
  centerBlock: { gap: spacing.sm, alignItems: 'center' },
  plans: { gap: spacing.sm },
  plan: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  planSelected: { borderColor: colors.accent, borderWidth: 2 },
  planInfo: { flex: 1, gap: 2 },
  planPrice: { alignItems: 'flex-end' },
  legal: { marginTop: spacing.sm },
  links: { flexDirection: 'row', justifyContent: 'center', marginBottom: spacing.lg },
});
