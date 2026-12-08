import AsyncStorage from '@react-native-async-storage/async-storage';
import { Share } from 'react-native';
import { LOCAL_QUOTES } from '@/data/quotes';
import { getSupabaseClient } from '@/lib/supabase';
import { logger } from '@/lib/logger';
import { formatLocalDateKey } from '@/lib/validation';
import { Quote, SupportedLanguage } from '@/types/models';

const LOCAL_FAVORITES_KEY = 'keepsake.favorite_quote_ids.v1';

/**
 * Computes a stable integer day index for a local calendar date (YYYY-MM-DD).
 * Guarantees MOT-02 (same quote all day) and MOT-03 (new quote on the next calendar day),
 * unaffected by timezone hour shifts or DST transitions.
 */
export function getLocalCalendarDayNumber(date: Date = new Date()): number {
  const utcMidnight = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor(utcMidnight / 86_400_000);
}

/**
 * Deterministically selects one motivational quote per local calendar day.
 * Consecutive days always advance by 1 through the ordered active quote pool,
 * guaranteeing a different quote on the next calendar day (as long as pool.length > 1).
 */
export function selectDailyQuote(
  quotes: Quote[],
  date: Date = new Date(),
  language: SupportedLanguage = 'en'
): Quote {
  const activeInLang = quotes.filter((q) => q.active && q.language === language);
  const pool =
    activeInLang.length > 0
      ? activeInLang
      : quotes.filter((q) => q.active);

  if (pool.length === 0) {
    return LOCAL_QUOTES[0]!;
  }

  const ordered = [...pool].sort((a, b) => a.sortOrder - b.sortOrder);
  const dayNumber = getLocalCalendarDayNumber(date);
  const index = ((dayNumber % ordered.length) + ordered.length) % ordered.length;
  return ordered[index]!;
}

export async function fetchQuotes(language: SupportedLanguage = 'en'): Promise<Quote[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return LOCAL_QUOTES;
  }

  try {
    const { data, error } = await supabase
      .from('quotes')
      .select('id, text, author, language, category, active, sort_order')
      .eq('active', true)
      .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return LOCAL_QUOTES;
    }

    const mapped: Quote[] = data.map((row) => ({
      id: row.id,
      text: row.text,
      author: row.author ?? null,
      language: row.language,
      category: row.category as Quote['category'],
      active: row.active,
      sortOrder: row.sort_order,
    }));

    // Ensure requested language has quotes, otherwise include local English fallback
    const hasRequestedLang = mapped.some((q) => q.language === language);
    return hasRequestedLang ? mapped : mapped.length > 0 ? mapped : LOCAL_QUOTES;
  } catch (err) {
    logger.warn('Failed to fetch remote quotes; using local library', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
    return LOCAL_QUOTES;
  }
}

export async function getLocalFavoriteIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

async function setLocalFavoriteIds(ids: string[]): Promise<void> {
  const unique = Array.from(new Set(ids));
  await AsyncStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(unique));
}

export async function loadFavoriteQuoteIds(userId: string | null): Promise<string[]> {
  const localIds = await getLocalFavoriteIds();
  const supabase = getSupabaseClient();

  if (!userId || !supabase) {
    return localIds;
  }

  try {
    const { data, error } = await supabase
      .from('favorite_quotes')
      .select('quote_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error || !data) {
      return localIds;
    }

    const remoteIds = data.map((row) => row.quote_id);
    await setLocalFavoriteIds(remoteIds);
    return remoteIds;
  } catch (err) {
    logger.warn('Could not load remote favorites; falling back to local cache', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
    return localIds;
  }
}

export async function syncGuestFavoritesToAccount(userId: string): Promise<string[]> {
  const localIds = await getLocalFavoriteIds();
  const supabase = getSupabaseClient();
  if (!supabase || localIds.length === 0) {
    return loadFavoriteQuoteIds(userId);
  }

  try {
    const rows = localIds.map((quoteId) => ({ user_id: userId, quote_id: quoteId }));
    await supabase.from('favorite_quotes').upsert(rows, { onConflict: 'user_id,quote_id' });
  } catch (err) {
    logger.warn('Could not merge guest favorites', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
  }

  return loadFavoriteQuoteIds(userId);
}

export async function toggleFavoriteQuote(
  quoteId: string,
  currentIds: string[],
  userId: string | null
): Promise<string[]> {
  const isAlreadyFavorite = currentIds.includes(quoteId);
  const nextIds = isAlreadyFavorite
    ? currentIds.filter((id) => id !== quoteId)
    : [quoteId, ...currentIds];

  await setLocalFavoriteIds(nextIds);

  const supabase = getSupabaseClient();
  if (userId && supabase) {
    try {
      if (isAlreadyFavorite) {
        await supabase
          .from('favorite_quotes')
          .delete()
          .eq('user_id', userId)
          .eq('quote_id', quoteId);
      } else {
        await supabase
          .from('favorite_quotes')
          .upsert({ user_id: userId, quote_id: quoteId }, { onConflict: 'user_id,quote_id' });
      }
    } catch (err) {
      logger.warn('Failed to sync favorite toggle remotely', {
        reason: err instanceof Error ? err.message : 'unknown',
      });
    }
  }

  return nextIds;
}

export async function shareQuote(quote: Quote): Promise<boolean> {
  try {
    const attribution = quote.author ? `\n— ${quote.author}\n\nKeepsake` : '\n\n— Keepsake';
    const result = await Share.share({
      message: `“${quote.text}”${attribution}`,
    });
    return result.action === Share.sharedAction;
  } catch (err) {
    logger.warn('Share sheet failed', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
    return false;
  }
}

export function getTodayDateKey(date: Date = new Date()): string {
  return formatLocalDateKey(date);
}

export async function clearLocalFavorites(): Promise<void> {
  await AsyncStorage.removeItem(LOCAL_FAVORITES_KEY);
}
