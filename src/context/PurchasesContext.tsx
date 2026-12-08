import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { PurchasesPackage } from 'react-native-purchases';
import { useAuth } from '@/context/AuthContext';
import {
  PurchaseResult,
  addCustomerInfoListener,
  configurePurchases,
  getCustomerInfo,
  hasPremiumEntitlement,
  identifyUser,
  loadPackages,
  purchasePackage,
  restorePurchases,
} from '@/services/purchaseService';

interface PurchasesContextValue {
  isPremium: boolean;
  isReady: boolean;
  isAvailable: boolean;
  packages: PurchasesPackage[];
  loadOfferings: () => Promise<void>;
  purchase: (pkg: PurchasesPackage) => Promise<PurchaseResult>;
  restore: () => Promise<PurchaseResult>;
}

const PurchasesContext = createContext<PurchasesContextValue | null>(null);

export function PurchasesProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [isAvailable, setIsAvailable] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);

  // Configure SDK once on mount
  useEffect(() => {
    setIsAvailable(configurePurchases());
  }, []);

  // Keep entitlement state in sync with the signed-in account
  useEffect(() => {
    if (!isAvailable || authLoading) {
      if (!isAvailable) setIsReady(true);
      return;
    }
    let cancelled = false;
    void (async () => {
      const info = (await identifyUser(user?.id ?? null)) ?? (await getCustomerInfo());
      if (cancelled) return;
      setIsPremium(hasPremiumEntitlement(info));
      setIsReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [isAvailable, authLoading, user?.id]);

  // React to renewals, expirations and purchases from other devices
  useEffect(() => {
    if (!isAvailable) return;
    return addCustomerInfoListener((info) => setIsPremium(hasPremiumEntitlement(info)));
  }, [isAvailable]);

  const loadOfferings = useCallback(async () => {
    setPackages(await loadPackages());
  }, []);

  const purchase = useCallback(async (pkg: PurchasesPackage) => {
    const result = await purchasePackage(pkg);
    if (result.ok && result.isPremium !== undefined) setIsPremium(result.isPremium);
    return result;
  }, []);

  const restore = useCallback(async () => {
    const result = await restorePurchases();
    if (result.ok && result.isPremium !== undefined) setIsPremium(result.isPremium);
    return result;
  }, []);

  const value = useMemo<PurchasesContextValue>(
    () => ({ isPremium, isReady, isAvailable, packages, loadOfferings, purchase, restore }),
    [isPremium, isReady, isAvailable, packages, loadOfferings, purchase, restore]
  );

  return <PurchasesContext.Provider value={value}>{children}</PurchasesContext.Provider>;
}

export function usePurchases(): PurchasesContextValue {
  const ctx = useContext(PurchasesContext);
  if (!ctx) {
    throw new Error('usePurchases must be used within PurchasesProvider');
  }
  return ctx;
}
