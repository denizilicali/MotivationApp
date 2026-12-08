import { SupportedLanguage } from '@/types/models';
import { en, TranslationDictionary } from './en';
import { de } from './de';
import { es } from './es';

const DICTIONARIES: Record<SupportedLanguage, TranslationDictionary> = {
  en,
  de,
  es,
};

export const LANGUAGE_OPTIONS: Array<{ code: SupportedLanguage; label: string; nativeLabel: string }> = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'de', label: 'German', nativeLabel: 'Deutsch' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español' },
];

export function getTranslations(language: SupportedLanguage): TranslationDictionary {
  return DICTIONARIES[language] ?? en;
}

export function interpolate(template: string, params: Record<string, string>): string {
  return Object.entries(params).reduce(
    (acc, [key, value]) => acc.replace(new RegExp(`\\{${key}\\}`, 'g'), value),
    template
  );
}
