export type ShopCurrency = "EUR" | "USD" | "GBP" | "USDT";

export type FxRates = {
  /** EUR received for 1 USDT (e.g. 0.92 means 1 USDT = €0.92). */
  usdtToEur: number;
  usdPerEur: number;
  gbpPerEur: number;
  usdtWalletAddress: string;
};

export const DEFAULT_FX_RATES: FxRates = {
  usdtToEur: 0.92,
  usdPerEur: 1.08,
  gbpPerEur: 0.86,
  usdtWalletAddress: "",
};

export const normalizeFxRates = (value?: Partial<FxRates> | null): FxRates => ({
  usdtToEur:
    typeof value?.usdtToEur === "number" && value.usdtToEur > 0
      ? value.usdtToEur
      : DEFAULT_FX_RATES.usdtToEur,
  usdPerEur:
    typeof value?.usdPerEur === "number" && value.usdPerEur > 0
      ? value.usdPerEur
      : DEFAULT_FX_RATES.usdPerEur,
  gbpPerEur:
    typeof value?.gbpPerEur === "number" && value.gbpPerEur > 0
      ? value.gbpPerEur
      : DEFAULT_FX_RATES.gbpPerEur,
  usdtWalletAddress: value?.usdtWalletAddress?.trim() ?? "",
});

export const convertEurTo = (
  amountEur: number,
  currency: ShopCurrency,
  rates: FxRates = DEFAULT_FX_RATES,
): number => {
  if (!Number.isFinite(amountEur)) return 0;
  if (currency === "USD") return amountEur * rates.usdPerEur;
  if (currency === "GBP") return amountEur * rates.gbpPerEur;
  if (currency === "USDT") {
    return rates.usdtToEur > 0 ? amountEur / rates.usdtToEur : amountEur;
  }
  return amountEur;
};

export const convertToEur = (
  amount: number,
  currency: ShopCurrency,
  rates: FxRates = DEFAULT_FX_RATES,
): number => {
  if (!Number.isFinite(amount)) return 0;
  if (currency === "USD") return rates.usdPerEur > 0 ? amount / rates.usdPerEur : amount;
  if (currency === "GBP") return rates.gbpPerEur > 0 ? amount / rates.gbpPerEur : amount;
  if (currency === "USDT") return amount * rates.usdtToEur;
  return amount;
};
