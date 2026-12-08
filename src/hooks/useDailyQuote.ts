import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { LOCAL_QUOTES } from '@/data/quotes';
import {
  fetchQuotes,
  getTodayDateKey,
  loadFavoriteQuoteIds,
  selectDailyQuote,
  shareQuote,
  toggleFavoriteQuote,
} from '@/services/quoteService';
import { Quote } from '@/types/models';

export function useDailyQuote() {
  const { user } = useAuth();
  const { preferences } = usePreferences();

  const [quotes, setQuotes] = useState<Quote[]>(LOCAL_QUOTES);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [dateKey, setDateKey] = useState<string>(() => getTodayDateKey());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const favoriteVersionRef = useRef<number>(0);

  // Refresh quote pool & favorites
  useEffect(() => {
    let mounted = true;
    const loadVersion = favoriteVersionRef.current;
    setIsLoading(true);

    (async () => {
      const [pool, favs] = await Promise.all([
        fetchQuotes(preferences.language),
        loadFavoriteQuoteIds(user?.id ?? null),
      ]);
      if (!mounted) return;
      setQuotes(pool);
      if (favoriteVersionRef.current === loadVersion) {
        setFavoriteIds(favs);
      }
      setIsLoading(false);
    })();

    return () => {
      mounted = false;
    };
  }, [preferences.language, user?.id]);

  // Watch calendar day rollovers both on foreground resume and at local midnight (MOT-03)
  useEffect(() => {
    const checkDateChange = () => {
      const currentKey = getTodayDateKey();
      setDateKey((prev) => (prev === currentKey ? prev : currentKey));
    };

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkDateChange();
      }
    });

    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      2
    );
    const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const midnightTimer = setTimeout(checkDateChange, msUntilMidnight);

    return () => {
      appStateSub.remove();
      clearTimeout(midnightTimer);
    };
  }, [dateKey]);

  const dailyQuote = useMemo(() => {
    const [year, month, day] = dateKey.split('-').map(Number);
    const localDate = new Date(year!, (month ?? 1) - 1, day ?? 1);
    return selectDailyQuote(quotes, localDate, preferences.language);
  }, [quotes, dateKey, preferences.language]);

  const isFavorite = useMemo(
    () => favoriteIds.includes(dailyQuote.id),
    [favoriteIds, dailyQuote.id]
  );

  const favoriteQuotes = useMemo(() => {
    const map = new Map(quotes.map((q) => [q.id, q]));
    return favoriteIds
      .map((id) => map.get(id))
      .filter((q): q is Quote => Boolean(q));
  }, [quotes, favoriteIds]);

  const toggleFavorite = useCallback(
    async (quoteId: string = dailyQuote.id) => {
      favoriteVersionRef.current += 1;
      const isAlreadyFavorite = favoriteIds.includes(quoteId);
      const optimistic = isAlreadyFavorite
        ? favoriteIds.filter((id) => id !== quoteId)
        : [quoteId, ...favoriteIds];
      setFavoriteIds(optimistic);
      const next = await toggleFavoriteQuote(quoteId, favoriteIds, user?.id ?? null);
      setFavoriteIds(next);
    },
    [dailyQuote.id, favoriteIds, user?.id]
  );

  const shareTodayQuote = useCallback(async () => {
    return shareQuote(dailyQuote);
  }, [dailyQuote]);

  return {
    dailyQuote,
    dateKey,
    quotes,
    favoriteIds,
    favoriteQuotes,
    isFavorite,
    isLoading,
    toggleFavorite,
    shareTodayQuote,
  };
}
