import { Platform } from 'react-native';
import Purchases, {
  CustomerInfo,
  PurchasesError,
  PurchasesPackage,
} from 'react-native-purchases';
import { logger } from '@/lib/logger';

/** RevenueCat entitlement identifier. Must match the entitlement created in the RevenueCat dashboard. */
export const PREMIUM_ENTITLEMENT_ID = 'premium';

/** Maximum simultaneously sealed capsules for free users. */
export const FREE_CAPSULE_LIMIT = 3;

/** Maximum saved messages for free users. */
export const FREE_FAVORITES_LIMIT = 10;

export interface PurchaseResult {
  ok: boolean;
  cancelled?: boolean;
  isPremium?: boolean;
  error?: string;
}

let configured = false;

function getApiKey(): string | undefined {
  const key =
    Platform.OS === 'ios'
      ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
      : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
  return key && key.trim().length > 0 ? key : undefined;
}

export function isPurchasesAvailable(): boolean {
  return configured;
}

/** Configures the RevenueCat SDK once. Safe to call repeatedly; no-op when keys are missing. */
export function configurePurchases(): boolean {
  if (configured) return true;
  const apiKey = getApiKey();
  if (!apiKey || Platform.OS === 'web') {
    logger.warn('purchases.configure.skipped', { reason: 'missing_key_or_web' });
    return false;
  }
  try {
    Purchases.configure({ apiKey });
    configured = true;
  } catch (err) {
    logger.error('purchases.configure.failed', { error: String(err) });
  }
  return configured;
}

export function hasPremiumEntitlement(info: CustomerInfo | null | undefined): boolean {
  return Boolean(info?.entitlements?.active?.[PREMIUM_ENTITLEMENT_ID]);
}

export function canCreateCapsule(isPremium: boolean, activeCapsuleCount: number): boolean {
  return isPremium || activeCapsuleCount < FREE_CAPSULE_LIMIT;
}

/** Removing a saved message is always allowed; only adding a new one can be limited. */
export function canSaveFavorite(
  isPremium: boolean,
  savedCount: number,
  alreadySaved: boolean
): boolean {
  return isPremium || alreadySaved || savedCount < FREE_FAVORITES_LIMIT;
}

export async function getCustomerInfo(): Promise<CustomerInfo | null> {
  if (!configured) return null;
  try {
    return await Purchases.getCustomerInfo();
  } catch (err) {
    logger.error('purchases.customerInfo.failed', { error: String(err) });
    return null;
  }
}

/** Links purchases to the signed-in Supabase user so premium follows the account across devices. */
export async function identifyUser(userId: string | null): Promise<CustomerInfo | null> {
  if (!configured) return null;
  try {
    if (userId) {
      const { customerInfo } = await Purchases.logIn(userId);
      return customerInfo;
    }
    if (await Purchases.isAnonymous()) {
      return await Purchases.getCustomerInfo();
    }
    return await Purchases.logOut();
  } catch (err) {
    logger.error('purchases.identify.failed', { error: String(err) });
    return null;
  }
}

export async function loadPackages(): Promise<PurchasesPackage[]> {
  if (!configured) return [];
  try {
    const offerings = await Purchases.getOfferings();
    return offerings.current?.availablePackages ?? [];
  } catch (err) {
    logger.error('purchases.offerings.failed', { error: String(err) });
    return [];
  }
}

export async function purchasePackage(pkg: PurchasesPackage): Promise<PurchaseResult> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return { ok: true, isPremium: hasPremiumEntitlement(customerInfo) };
  } catch (err) {
    const e = err as PurchasesError & { userCancelled?: boolean };
    if (e?.userCancelled) {
      return { ok: false, cancelled: true };
    }
    logger.error('purchases.purchase.failed', { code: String(e?.code ?? 'unknown') });
    return { ok: false, error: e?.message ?? 'Purchase failed' };
  }
}

export async function restorePurchases(): Promise<PurchaseResult> {
  if (!configured) return { ok: false, error: 'Purchases unavailable' };
  try {
    const info = await Purchases.restorePurchases();
    return { ok: true, isPremium: hasPremiumEntitlement(info) };
  } catch (err) {
    logger.error('purchases.restore.failed', { error: String(err) });
    return { ok: false, error: (err as Error)?.message ?? 'Restore failed' };
  }
}

export function addCustomerInfoListener(listener: (info: CustomerInfo) => void): () => void {
  if (!configured) return () => undefined;
  Purchases.addCustomerInfoUpdateListener(listener);
  return () => {
    Purchases.removeCustomerInfoUpdateListener(listener);
  };
}

export const MANAGE_SUBSCRIPTION_URL =
  Platform.OS === 'ios'
    ? 'https://apps.apple.com/account/subscriptions'
    : 'https://play.google.com/store/account/subscriptions';
