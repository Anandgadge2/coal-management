import catalog from '../../packages/i18n/messages.json';

export type Locale = 'en-IN' | 'hi-IN' | 'or-IN';

export const LOCALES: Array<{ code: Locale; label: string; nativeLabel: string }> = [
  { code: 'en-IN', label: 'English', nativeLabel: 'English' },
  { code: 'hi-IN', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'or-IN', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ' },
];

export const DEFAULT_LOCALE: Locale = 'en-IN';

type MessageMap = Record<string, Partial<Record<Locale, string>>>;
const MESSAGES = catalog.messages as MessageMap;

export function isSupportedLocale(value: unknown): value is Locale {
  return value === 'en-IN' || value === 'hi-IN' || value === 'or-IN';
}

export function t(
  key: string,
  locale: Locale = DEFAULT_LOCALE,
  params?: Record<string, string | number>,
): string {
  const entry = MESSAGES[key];
  let text = entry?.[locale] ?? entry?.['en-IN'] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

export function formatErrorMessage(
  code: string,
  locale: Locale = DEFAULT_LOCALE,
  params?: Record<string, string | number>,
  fallback?: string,
): string {
  const key = `error.${code}`;
  if (MESSAGES[key]) {
    return t(key, locale, params);
  }
  return fallback ?? code;
}
