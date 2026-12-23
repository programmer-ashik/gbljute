export const SUPPORTED_LOCALES = ['en', 'es', 'nl', 'de', 'ar'] as const;

export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = 'en';

export const DEFAULT_ACTIVE_LOCALES: AppLocale[] = ['en', 'es', 'nl', 'de', 'ar'];

export const LOCALE_LABELS: Record<AppLocale, string> = {
  en: 'EN',
  es: 'ES',
  nl: 'NL',
  de: 'DE',
  ar: 'AR',
};

export const LOCALE_NAMES: Record<AppLocale, string> = {
  en: 'English',
  es: 'Español',
  nl: 'Nederlands',
  de: 'Deutsch',
  ar: 'العربية',
};

export const LOCALE_OG: Record<AppLocale, string> = {
  en: 'en_GB',
  es: 'es_ES',
  nl: 'nl_NL',
  de: 'de_DE',
  ar: 'ar_SA',
};

export const LOCALE_INTL: Record<AppLocale, string> = {
  en: 'en-GB',
  es: 'es-ES',
  nl: 'nl-NL',
  de: 'de-DE',
  ar: 'ar-SA',
};

export const isLocale = (value: unknown): value is AppLocale =>
  typeof value === 'string' &&
  (SUPPORTED_LOCALES as readonly string[]).includes(value);

export const resolveActiveLocales = (
  active?: readonly string[] | null,
): AppLocale[] => {
  const filtered = (Array.isArray(active) ? active : [])
    .map((code) => String(code).toLowerCase())
    .filter(isLocale);
  const unique = [...new Set(filtered)];
  if (!unique.includes(DEFAULT_LOCALE)) unique.unshift(DEFAULT_LOCALE);
  return unique.length ? unique : [...DEFAULT_ACTIVE_LOCALES];
};

export const localeFromPath = (pathname: string): AppLocale | null => {
  const first = pathname.split('/').filter(Boolean)[0];
  return first && isLocale(first) ? first : null;
};

export const withLocalePath = (pathname: string, locale: AppLocale): string => {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] && isLocale(parts[0])) {
    parts[0] = locale;
    return `/${parts.join('/')}`;
  }
  return pathname;
};

export const productLocaleHref = (slug: string, locale: AppLocale = DEFAULT_LOCALE): string =>
  `/${locale}/products/${slug.replace(/^\/+|\/+$/g, '')}`;
