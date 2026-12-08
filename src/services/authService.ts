import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { logger } from '@/lib/logger';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { clearCapsuleDraft } from '@/services/capsuleService';
import { cancelAllDailyNotifications } from '@/services/notificationService';
import { clearLocalPreferences } from '@/services/preferencesService';
import { clearLocalFavorites } from '@/services/quoteService';
import { AuthUser } from '@/types/models';

WebBrowser.maybeCompleteAuthSession();

export type AuthActionResult =
  | { ok: true; user: AuthUser }
  | { ok: false; code: 'NOT_CONFIGURED' | 'CANCELLED' | 'ERROR'; message: string };

function mapSupabaseUser(user: {
  id: string;
  email?: string | null;
  app_metadata?: Record<string, unknown>;
}): AuthUser {
  const rawProvider = String(user.app_metadata?.provider ?? 'unknown');
  const provider: AuthUser['provider'] =
    rawProvider === 'apple' || rawProvider === 'google' ? rawProvider : 'unknown';

  return {
    id: user.id,
    email: user.email ?? null,
    provider,
  };
}

export async function getCurrentAuthUser(): Promise<AuthUser | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user) {
    return null;
  }
  return mapSupabaseUser(data.session.user);
}

/**
 * Signs in with Apple.
 * Uses native Apple Sign-In + cryptographic nonce on iOS, falling back to
 * Supabase OAuth in a secure browser session on Android/Web.
 */
export async function signInWithApple(): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, code: 'NOT_CONFIGURED', message: 'Supabase is not configured.' };
  }
  const supabase = getSupabaseClient()!;

  try {
    if (Platform.OS === 'ios' && (await AppleAuthentication.isAvailableAsync())) {
      const rawNonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        rawNonce
      );

      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });

      if (!credential.identityToken) {
        return { ok: false, code: 'ERROR', message: 'Apple sign-in did not return an identity token.' };
      }

      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
        nonce: rawNonce,
      });

      if (error || !data.user) {
        logger.error('Apple token exchange failed', { code: error?.status });
        return { ok: false, code: 'ERROR', message: error?.message ?? 'Apple sign-in failed.' };
      }

      return { ok: true, user: mapSupabaseUser(data.user) };
    }

    return signInWithOAuthProvider('apple');
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'ERR_REQUEST_CANCELED') {
      return { ok: false, code: 'CANCELLED', message: 'Sign-in cancelled.' };
    }
    logger.error('Apple sign-in error', err);
    return { ok: false, code: 'ERROR', message: 'Unable to sign in with Apple.' };
  }
}

export async function signInWithGoogle(): Promise<AuthActionResult> {
  return signInWithOAuthProvider('google');
}

async function signInWithOAuthProvider(provider: 'apple' | 'google'): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, code: 'NOT_CONFIGURED', message: 'Supabase is not configured.' };
  }
  const supabase = getSupabaseClient()!;

  try {
    const redirectTo = Linking.createURL('auth/callback');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error || !data.url) {
      logger.error('OAuth init failed', { provider, status: error?.status });
      return { ok: false, code: 'ERROR', message: 'Could not start sign-in.' };
    }

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success' || !result.url) {
      return { ok: false, code: 'CANCELLED', message: 'Sign-in cancelled.' };
    }

    const parsedUrl = new URL(result.url);
    const authCode = parsedUrl.searchParams.get('code');

    if (authCode) {
      const { data: exchangeData, error: exchangeError } =
        await supabase.auth.exchangeCodeForSession(authCode);

      if (exchangeError || !exchangeData.user) {
        logger.error('OAuth PKCE exchange failed', { provider });
        return { ok: false, code: 'ERROR', message: 'Could not complete sign-in.' };
      }
      return { ok: true, user: mapSupabaseUser(exchangeData.user) };
    }

    // Fallback for implicit fragment tokens if configured that way
    const hashParams = new URLSearchParams(parsedUrl.hash.replace(/^#/, ''));
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');

    if (accessToken && refreshToken) {
      const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });

      if (sessionError || !sessionData.user) {
        return { ok: false, code: 'ERROR', message: 'Could not establish session.' };
      }
      return { ok: true, user: mapSupabaseUser(sessionData.user) };
    }

    return { ok: false, code: 'ERROR', message: 'No credentials returned from provider.' };
  } catch (err) {
    logger.error('OAuth sign-in error', err, { provider });
    return { ok: false, code: 'ERROR', message: 'Unable to complete sign-in.' };
  }
}

export async function signOut(): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
}

/**
 * Permanently deletes the authenticated user's account and all associated personal data
 * via the `delete-account` Edge Function, and clears local device caches (AUTH-06).
 */
export async function deleteAccountAndData(): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, error: 'Backend is not configured.' };
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) {
      return { ok: false, error: 'You must be signed in to delete your account.' };
    }

    const { error } = await supabase.functions.invoke('delete-account', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (error) {
      logger.error('delete-account edge function failed', { status: error.name });
      return { ok: false, error: 'Unable to delete account right now. Please try again.' };
    }

    await supabase.auth.signOut();
    await Promise.all([
      cancelAllDailyNotifications(),
      clearCapsuleDraft(),
      clearLocalFavorites(),
      clearLocalPreferences(),
    ]);

    return { ok: true };
  } catch (err) {
    logger.error('deleteAccountAndData error', err);
    return { ok: false, error: 'Unable to delete account right now.' };
  }
}
