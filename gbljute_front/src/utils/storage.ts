import {
  AUTH_REFRESH_TOKEN_KEY,
  AUTH_TOKEN_KEY,
  CONSENT_KEY,
  CURRENCY_KEY,
  GUEST_CART_KEY,
  LANGUAGE_KEY,
} from './constants';
import type { CookieConsent, CurrencyCode, Language, LocalCartItem } from '@/types';
import { isLocale } from '@/i18n/locales';

const isBrowser = () => typeof window !== 'undefined';

export const getAccessToken = (): string | null =>
  isBrowser() ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

export const authHeaders = (extra: Record<string, string> = {}): Record<string, string> => {
  const token = getAccessToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const getRefreshToken = (): string | null =>
  isBrowser() ? localStorage.getItem(AUTH_REFRESH_TOKEN_KEY) : null;

export const setAuthTokens = (accessToken: string, refreshToken: string): void => {
  if (!isBrowser()) return;
  localStorage.setItem(AUTH_TOKEN_KEY, accessToken);
  localStorage.setItem(AUTH_REFRESH_TOKEN_KEY, refreshToken);
};

export const clearAuthTokens = (): void => {
  if (!isBrowser()) return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_REFRESH_TOKEN_KEY);
};

export const readLanguage = (): Language => {
  if (!isBrowser()) return 'en';
  const value = localStorage.getItem(LANGUAGE_KEY);
  return isLocale(value) ? value : 'en';
};

export const writeLanguage = (language: Language): void => {
  if (!isBrowser()) return;
  localStorage.setItem(LANGUAGE_KEY, language);
  document.cookie = `lang=${language}; path=/; max-age=31536000; samesite=lax`;
};

export const readCurrency = (): CurrencyCode => {
  if (!isBrowser()) return 'EUR';
  const value = localStorage.getItem(CURRENCY_KEY);
  if (value === 'USD' || value === 'GBP' || value === 'EUR' || value === 'USDT') {
    return value;
  }
  return 'EUR';
};

export const writeCurrency = (currency: CurrencyCode): void => {
  if (!isBrowser()) return;
  localStorage.setItem(CURRENCY_KEY, currency);
};

export const readConsent = (): CookieConsent | null => {
  if (!isBrowser()) return null;
  const raw = localStorage.getItem(CONSENT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CookieConsent;
    if (parsed && parsed.necessary === true) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
};

export const writeConsent = (consent: CookieConsent): void => {
  if (!isBrowser()) return;
  localStorage.setItem(CONSENT_KEY, JSON.stringify(consent));
};

export const readGuestCart = (): LocalCartItem[] => {
  if (!isBrowser()) return [];
  const raw = localStorage.getItem(GUEST_CART_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as LocalCartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const writeGuestCart = (items: LocalCartItem[]): void => {
  if (!isBrowser()) return;
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
};

export const clearGuestCart = (): void => {
  if (!isBrowser()) return;
  localStorage.removeItem(GUEST_CART_KEY);
};
