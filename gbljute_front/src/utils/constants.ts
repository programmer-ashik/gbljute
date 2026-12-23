import type { CurrencyCode, Language } from "@/types";

const localApiUrl = "http://127.0.0.1:5003/api/v1";
const configuredServerApiUrl = process.env.API_BASE_URL;
const backendApiUrl = process.env.BACKEND_URL
  ? `${process.env.BACKEND_URL.replace(/\/$/, "")}/api/v1`
  : undefined;

// BACKEND_URL is the production server-to-server address used by Next rewrites.
// A checked-in local API_BASE_URL must not override it on a deployed server.
export const SERVER_API_BASE_URL =
  process.env.NODE_ENV === "production"
    ? (backendApiUrl ?? configuredServerApiUrl ?? localApiUrl)
    : (configuredServerApiUrl ?? backendApiUrl ?? localApiUrl);

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (typeof window === "undefined" ? SERVER_API_BASE_URL : "/api/v1");

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production" ? "https://www.gbltrade.es" : "http://localhost:3000");

export const AUTH_TOKEN_KEY = "gbljute_front_access_token";
export const AUTH_REFRESH_TOKEN_KEY = "gbljute_front_refresh_token";
export const LANGUAGE_KEY = "gbljute_front_lang";
export const CURRENCY_KEY = "gbljute_front_currency";
export const CONSENT_KEY = "gbljute_front_cookie_consent";
export const GUEST_CART_KEY = "gbljute_front_guest_cart";

export const DEFAULT_LANGUAGE: Language = "en";
export const DEFAULT_CURRENCY: CurrencyCode = "EUR";
export const SHOP_COUNTRY = "ES";
export const STANDARD_VAT_RATE = 0.21;

export const EUR_RATES: Record<CurrencyCode, number> = {
  EUR: 1,
  USD: 1.08,
  GBP: 0.86,
  USDT: 1 / 0.92,
};

export const DEFAULT_FX_RATES = {
  usdtToEur: 0.92,
  usdPerEur: 1.08,
  gbpPerEur: 0.86,
};

export const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
  USDT: "USDT",
};

export const HERO_IMAGES = [""];
