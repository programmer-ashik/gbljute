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

const getStored = (key: string): string | null => {
  if (!isBrowser()) return null;
  try { return localStorage.getItem(key); } catch { return null; }
};

const setStored = (key: string, value: string): void => {
  if (!isBrowser()) return;
  try { localStorage.setItem(key, value); } catch { /* storage may be unavailable */ }
};

const removeStored = (key: string): void => {
  if (!isBrowser()) return;
  try { localStorage.removeItem(key); } catch { /* storage may be unavailable */ }
};

export const getAccessToken = (): string | null => getStored(AUTH_TOKEN_KEY);

export const authHeaders = (extra: Record<string, string> = {}): Record<string, string> => {
  const token = getAccessToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const getRefreshToken = (): string | null => getStored(AUTH_REFRESH_TOKEN_KEY);

export const setAuthTokens = (accessToken: string, refreshToken: string): void => {
  if (!isBrowser()) return;
  setStored(AUTH_TOKEN_KEY, accessToken);
  setStored(AUTH_REFRESH_TOKEN_KEY, refreshToken);
};

export const clearAuthTokens = (): void => {
  if (!isBrowser()) return;
  removeStored(AUTH_TOKEN_KEY);
  removeStored(AUTH_REFRESH_TOKEN_KEY);
};

export const readLanguage = (): Language => {
  if (!isBrowser()) return 'en';
  let cookieValue: string | undefined;
  try { cookieValue = document.cookie.split('; ').find((part) => part.startsWith('lang='))?.slice(5); } catch { /* cookies may be unavailable */ }
  if (isLocale(cookieValue)) return cookieValue;
  try {
    const value = localStorage.getItem(LANGUAGE_KEY);
    return isLocale(value) ? value : 'en';
  } catch {
    return 'en';
  }
};

export const writeLanguage = (language: Language): void => {
  if (!isBrowser()) return;
  if (!isLocale(language)) return;
  setStored(LANGUAGE_KEY, language);
  try { document.cookie = `lang=${language}; path=/; max-age=31536000; samesite=lax`; } catch { /* cookies may be unavailable */ }
};

export const readCurrency = (): CurrencyCode => {
  if (!isBrowser()) return 'EUR';
  const value = getStored(CURRENCY_KEY);
  if (value === 'USD' || value === 'GBP' || value === 'EUR' || value === 'USDT') {
    return value;
  }
  return 'EUR';
};

export const writeCurrency = (currency: CurrencyCode): void => {
  if (!isBrowser()) return;
  setStored(CURRENCY_KEY, currency);
};

export const readConsent = (): CookieConsent | null => {
  if (!isBrowser()) return null;
  const raw = getStored(CONSENT_KEY);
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
  setStored(CONSENT_KEY, JSON.stringify(consent));
};

export const readGuestCart = (): LocalCartItem[] => {
  if (!isBrowser()) return [];
  const raw = getStored(GUEST_CART_KEY);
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
  setStored(GUEST_CART_KEY, JSON.stringify(items));
};

export const clearGuestCart = (): void => {
  if (!isBrowser()) return;
  removeStored(GUEST_CART_KEY);
};
