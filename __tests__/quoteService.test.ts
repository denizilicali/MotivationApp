import AsyncStorage from '@react-native-async-storage/async-storage';
import { Share } from 'react-native';
import { LOCAL_QUOTES } from '@/data/quotes';
import {
  getLocalCalendarDayNumber,
  loadFavoriteQuoteIds,
  selectDailyQuote,
  shareQuote,
  toggleFavoriteQuote,
} from '@/services/quoteService';

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

describe('quoteService (MOT-01..MOT-05, 1000+ EN & DE philosophers/scientists)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it('includes at least 1,000 unique attributed quotes in English AND 1,000+ in German', () => {
    const enQuotes = LOCAL_QUOTES.filter((q) => q.language === 'en');
    const deQuotes = LOCAL_QUOTES.filter((q) => q.language === 'de');

    expect(enQuotes.length).toBeGreaterThanOrEqual(1000);
    expect(deQuotes.length).toBeGreaterThanOrEqual(1000);

    const uniqueEn = new Set(enQuotes.map((q) => normalize(q.text)));
    const uniqueDe = new Set(deQuotes.map((q) => normalize(q.text)));
    expect(uniqueEn.size).toBe(enQuotes.length);
    expect(uniqueDe.size).toBe(deQuotes.length);

    for (const q of LOCAL_QUOTES) {
      expect(q.author && q.author.trim().length > 0).toBe(true);
    }
  });

  it('selects language-appropriate quotes for English and German', () => {
    const date = new Date(2026, 5, 15, 10, 0, 0);
    const enQuote = selectDailyQuote(LOCAL_QUOTES, date, 'en');
    const deQuote = selectDailyQuote(LOCAL_QUOTES, date, 'de');

    expect(enQuote.language).toBe('en');
    expect(deQuote.language).toBe('de');
    expect(enQuote.id).not.toBe(deQuote.id);
  });

  it('MOT-01 & MOT-02: selects the exact same quote throughout a single calendar day', () => {
    const morning = new Date(2026, 5, 15, 6, 5, 0);
    const noon = new Date(2026, 5, 15, 12, 30, 0);
    const lateNight = new Date(2026, 5, 15, 23, 59, 59);

    const qMorning = selectDailyQuote(LOCAL_QUOTES, morning, 'en');
    const qNoon = selectDailyQuote(LOCAL_QUOTES, noon, 'en');
    const qNight = selectDailyQuote(LOCAL_QUOTES, lateNight, 'en');

    expect(qMorning.id).toBe(qNoon.id);
    expect(qNoon.id).toBe(qNight.id);
  });

  it('MOT-03: automatically selects a different quote on the next calendar day', () => {
    const today = new Date(2026, 5, 15, 23, 59, 0);
    const tomorrow = new Date(2026, 5, 16, 0, 1, 0);

    const qToday = selectDailyQuote(LOCAL_QUOTES, today, 'en');
    const qTomorrow = selectDailyQuote(LOCAL_QUOTES, tomorrow, 'en');

    expect(qToday.id).not.toBe(qTomorrow.id);
  });

  it('handles DST transition days without skipping or repeating calendar day numbers', () => {
    const beforeDst = getLocalCalendarDayNumber(new Date(2026, 2, 28, 10, 0));
    const dstDay = getLocalCalendarDayNumber(new Date(2026, 2, 29, 10, 0));
    const afterDst = getLocalCalendarDayNumber(new Date(2026, 2, 30, 10, 0));

    expect(dstDay - beforeDst).toBe(1);
    expect(afterDst - dstDay).toBe(1);
  });

  it('MOT-04: allows adding and removing favorite quotes locally in guest mode', async () => {
    const initial = await loadFavoriteQuoteIds(null);
    expect(initial).toEqual([]);

    const quoteId = LOCAL_QUOTES[0]!.id;
    const afterAdd = await toggleFavoriteQuote(quoteId, initial, null);
    expect(afterAdd).toEqual([quoteId]);

    const persisted = await loadFavoriteQuoteIds(null);
    expect(persisted).toEqual([quoteId]);

    const afterRemove = await toggleFavoriteQuote(quoteId, persisted, null);
    expect(afterRemove).toEqual([]);
  });

  it('MOT-05: invokes native share sheet with formatted quote text and author attribution', async () => {
    const shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });

    const quote = LOCAL_QUOTES[0]!;
    const shared = await shareQuote(quote);

    expect(shared).toBe(true);
    expect(shareSpy).toHaveBeenCalledWith({
      message: expect.stringContaining(quote.text),
    });
    if (quote.author) {
      expect(shareSpy).toHaveBeenCalledWith({
        message: expect.stringContaining(quote.author),
      });
    }
  });
});
