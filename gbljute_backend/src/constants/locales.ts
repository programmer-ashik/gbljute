export const SUPPORTED_LOCALES = ["en", "es", "nl", "de", "ar"] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: SupportedLocale = "en";

export type LocaleMap = Record<SupportedLocale, string>;

export const emptyLocaleMap = (): LocaleMap => ({
  en: "",
  es: "",
  nl: "",
  de: "",
  ar: "",
});

export const isSupportedLocale = (value: unknown): value is SupportedLocale =>
  typeof value === "string" &&
  (SUPPORTED_LOCALES as readonly string[]).includes(value.toLowerCase());

export const normalizeLocale = (value: unknown): SupportedLocale | undefined => {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const normalized = value.toLowerCase();
  if (isSupportedLocale(normalized)) return normalized;
  const prefix = normalized.split("-")[0];
  return isSupportedLocale(prefix) ? prefix : undefined;
};
