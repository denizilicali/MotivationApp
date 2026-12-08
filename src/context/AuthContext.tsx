import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase';
import {
  AuthActionResult,
  deleteAccountAndData,
  getCurrentAuthUser,
  signInWithApple,
  signInWithGoogle,
  signOut as authSignOut,
} from '@/services/authService';
import { registerPushToken } from '@/services/notificationService';
import { syncGuestFavoritesToAccount } from '@/services/quoteService';
import { AuthUser } from '@/types/models';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signInApple: () => Promise<AuthActionResult>;
  signInGoogle: () => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const handlePostSignIn = useCallback(async (signedInUser: AuthUser) => {
    await Promise.all([
      syncGuestFavoritesToAccount(signedInUser.id),
      registerPushToken(signedInUser.id),
    ]);
  }, []);

  useEffect(() => {
    let mounted = true;

    (async () => {
      const existing = await getCurrentAuthUser();
      if (mounted) {
        setUser(existing);
        setIsLoading(false);
        if (existing) {
          void registerPushToken(existing.id);
        }
      }
    })();

    const supabase = getSupabaseClient();
    if (!supabase) {
      return () => {
        mounted = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        const rawProvider = String(session.user.app_metadata?.provider ?? 'unknown');
        const provider: AuthUser['provider'] =
          rawProvider === 'apple' || rawProvider === 'google' ? rawProvider : 'unknown';
        setUser({
          id: session.user.id,
          email: session.user.email ?? null,
          provider,
        });
      } else {
        setUser(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signInApple = useCallback(async () => {
    const result = await signInWithApple();
    if (result.ok) {
      setUser(result.user);
      void handlePostSignIn(result.user);
    }
    return result;
  }, [handlePostSignIn]);

  const signInGoogle = useCallback(async () => {
    const result = await signInWithGoogle();
    if (result.ok) {
      setUser(result.user);
      void handlePostSignIn(result.user);
    }
    return result;
  }, [handlePostSignIn]);

  const signOut = useCallback(async () => {
    await authSignOut();
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    const result = await deleteAccountAndData();
    if (result.ok) {
      setUser(null);
    }
    return result;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      signInApple,
      signInGoogle,
      signOut,
      deleteAccount,
    }),
    [user, isLoading, signInApple, signInGoogle, signOut, deleteAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
