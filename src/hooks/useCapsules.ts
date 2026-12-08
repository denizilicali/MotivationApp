import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { CapsuleServiceError, deleteCapsule, listUserCapsules } from '@/services/capsuleService';
import { CapsuleSummary } from '@/types/models';

export function useCapsules() {
  const { user } = useAuth();
  const [capsules, setCapsules] = useState<CapsuleSummary[]>([]);
  const [serverNow, setServerNow] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCapsules = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!user) {
        setCapsules([]);
        setError(null);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      if (mode === 'refresh') {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const result = await listUserCapsules();
        setCapsules(result.capsules);
        setServerNow(result.serverNow);
      } catch (err) {
        if (err instanceof CapsuleServiceError) {
          setError(err.message);
        } else {
          setError('Could not load capsules.');
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [user]
  );

  useEffect(() => {
    void fetchCapsules('initial');
  }, [fetchCapsules]);

  // Re-check server status on app resume so capsules become Ready automatically (CAP-06)
  useEffect(() => {
    if (!user) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void fetchCapsules('refresh');
      }
    });
    return () => sub.remove();
  }, [user, fetchCapsules]);

  const removeCapsule = useCallback(async (capsuleId: string) => {
    await deleteCapsule(capsuleId);
    setCapsules((prev) => prev.filter((c) => c.id !== capsuleId));
  }, []);

  const readyCapsules = useMemo(
    () => capsules.filter((c) => c.status === 'ready'),
    [capsules]
  );
  const lockedCapsules = useMemo(
    () => capsules.filter((c) => c.status === 'locked'),
    [capsules]
  );
  const openedCapsules = useMemo(
    () => capsules.filter((c) => c.status === 'opened'),
    [capsules]
  );

  const refresh = useCallback(() => fetchCapsules('refresh'), [fetchCapsules]);
  const reload = useCallback(() => fetchCapsules('initial'), [fetchCapsules]);

  return {
    capsules,
    readyCapsules,
    lockedCapsules,
    openedCapsules,
    serverNow,
    isLoading,
    isRefreshing,
    error,
    refresh,
    reload,
    removeCapsule,
  };
}
