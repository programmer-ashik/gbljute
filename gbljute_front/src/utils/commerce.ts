import type { AppSettings, Product } from '@/types';

export function productIsCustomizable(product: Product) {
  return Boolean(product.isCustomizable || product.customization?.enabled);
}

export function showDirectPurchase(settings: AppSettings | undefined, _product?: Product) {
  return settings?.businessMode?.b2c !== false;
}

export function showQuotation(settings: AppSettings | undefined, _product?: Product) {
  return settings?.businessMode?.b2b !== false;
}
