import enQuotes from './quotes.en.json';
import deQuotes from './quotes.de.json';
import { Quote, QuoteCategory, SupportedLanguage } from '@/types/models';

interface RawJsonQuote {
  id: string;
  text: string;
  author: string;
  category: string;
  sortOrder: number;
}

function hydrateQuotes(items: RawJsonQuote[], language: SupportedLanguage): Quote[] {
  return items.map((item) => ({
    id: item.id,
    text: item.text,
    author: item.author,
    language,
    category: item.category as QuoteCategory,
    active: true,
    sortOrder: item.sortOrder,
  }));
}

/**
 * Curated collection of 2,000+ verified quotes from classical philosophers and
 * renowned scientists in English and German (zero duplicates per language).
 * Stored locally for instant offline availability and mirrored in PostgreSQL (`public.quotes`).
 */
export const LOCAL_QUOTES: Quote[] = [
  ...hydrateQuotes(enQuotes as RawJsonQuote[], 'en'),
  ...hydrateQuotes(deQuotes as RawJsonQuote[], 'de'),
];
