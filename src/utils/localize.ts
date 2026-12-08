import type { Language } from '../types/stroke';

/** BCP-47 collation locales used for locale-aware sorting. */
export const LOCALE_COLLATE_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

/**
 * Picks the localized string for the active language, falling back to English
 * when the translation is missing or blank.
 */
export function pickLocalizedText(
  en: string,
  hi: string | undefined,
  mr: string | undefined,
  language: Language,
): string {
  if (language === 'hi') {
    const trimmed = hi?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : en;
  }
  if (language === 'mr') {
    const trimmed = mr?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : en;
  }
  return en;
}
