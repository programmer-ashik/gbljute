import {
  CURRENCY_SYMBOL,
  DEFAULT_FX_RATES,
  SHOP_COUNTRY,
  STANDARD_VAT_RATE,
} from './constants';
import type { AppSettings, CurrencyCode, Language, Product, ProductDiscount } from '@/types';
import { LOCALE_INTL } from '@/i18n/locales';
import { t } from '@/i18n/dictionary';

export type FxRates = {
  usdtToEur: number;
  usdPerEur: number;
  gbpPerEur: number;
};

export const normalizeFxRates = (value?: AppSettings['fxRates'] | null): FxRates => ({
  usdtToEur:
    typeof value?.usdtToEur === 'number' && value.usdtToEur > 0
      ? value.usdtToEur
      : DEFAULT_FX_RATES.usdtToEur,
  usdPerEur:
    typeof value?.usdPerEur === 'number' && value.usdPerEur > 0
      ? value.usdPerEur
      : DEFAULT_FX_RATES.usdPerEur,
  gbpPerEur:
    typeof value?.gbpPerEur === 'number' && value.gbpPerEur > 0
      ? value.gbpPerEur
      : DEFAULT_FX_RATES.gbpPerEur,
});

export const convertFromEur = (
  amountEur: number,
  currency: CurrencyCode,
  rates: FxRates = DEFAULT_FX_RATES,
): number => {
  if (currency === 'USD') return amountEur * rates.usdPerEur;
  if (currency === 'GBP') return amountEur * rates.gbpPerEur;
  if (currency === 'USDT') return rates.usdtToEur > 0 ? amountEur / rates.usdtToEur : amountEur;
  return amountEur;
};

export const formatMoney = (
  amountEur: number,
  currency: CurrencyCode,
  language: Language,
  rates: FxRates = DEFAULT_FX_RATES,
): string => {
  const value = convertFromEur(amountEur, currency, rates);
  if (currency === 'USDT') {
    return `${new Intl.NumberFormat(LOCALE_INTL[language], {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)} USDT`;
  }
  return new Intl.NumberFormat(LOCALE_INTL[language], {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(value);
};

export const isDiscountLive = (discount?: ProductDiscount): boolean => {
  if (!discount?.isActive || discount.type === 'none') return false;
  const now = Date.now();
  if (discount.startDate && new Date(discount.startDate).getTime() > now) return false;
  if (discount.endDate && new Date(discount.endDate).getTime() < now) return false;
  return true;
};

export const effectivePrice = (product: Product): number => {
  if (isDiscountLive(product.discount) && product.discount?.discountPrice) {
    return product.discount.discountPrice;
  }
  if (product.discountPrice && product.discountPrice > 0 && product.discountPrice < product.basePrice) {
    return product.discountPrice;
  }
  return product.basePrice;
};

export const vatLabel = (language: Language, reverseCharge: boolean): string => {
  void CURRENCY_SYMBOL.EUR;
  const copy = t(language);
  return reverseCharge ? copy.vatExcluded : copy.vatIncluded;
};

export const netFromGross = (grossInclVat: number): number =>
  Number((grossInclVat / (1 + STANDARD_VAT_RATE)).toFixed(2));

export const isEuVatId = (value: string): boolean =>
  /^[A-Z]{2}[A-Z0-9]{8,12}$/i.test(value.trim());

export const isReverseChargeEligible = (vatId?: string): boolean => {
  if (!vatId || !isEuVatId(vatId)) return false;
  return vatId.trim().slice(0, 2).toUpperCase() !== SHOP_COUNTRY;
};
