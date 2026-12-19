import type { Language, QuotationItemVariant, QuoteDraftItem, QuoteDraftVariant } from '@/types';
import { SUPPORTED_LOCALES } from '@/i18n/locales';
import { t } from '@/i18n/dictionary';

/**
 * A quote line is one product configuration. Two colours, sizes or customizations of the
 * same product are separate lines, so adding one never overwrites the other.
 */
export function buildQuoteLineKey(productId: string, variant?: QuoteDraftVariant): string {
  if (!variant) return productId;
  const parts = [
    variant.sku || [variant.size, variant.color, variant.weight].filter(Boolean).join('/'),
    variant.customization === 'branded'
      ? `branded:${[...(variant.customizationSides ?? [])].sort().join('+')}`
      : '',
  ].filter(Boolean);
  return parts.length ? `${productId}|${parts.join('|')}` : productId;
}

/** Drafts saved before lines had keys fall back to the product id. */
export const quoteLineKey = (item: Pick<QuoteDraftItem, 'key' | 'productId'>): string =>
  item.key || item.productId;

/** Product name in the shopper's current language, whatever language it was added in. */
export const quoteItemName = (item: QuoteDraftItem, language: Language): string =>
  item.names?.[language] || item.names?.en || item.name;

/** Builds the `names` map from a function that gives the title in one language. */
export function namesForAllLanguages(title: (language: Language) => string): Partial<Record<Language, string>> {
  const names: Partial<Record<Language, string>> = {};
  for (const language of SUPPORTED_LOCALES) {
    const value = title(language).trim();
    if (value) names[language] = value;
  }
  return names;
}

/** "Large · Natural · 300 gr · Branded: Front, Back", in the current language. */
export function quoteVariantLabel(item: QuoteDraftItem, language: Language): string {
  const variant = item.variant;
  if (!variant) return '';
  const copy = t(language).quote;
  const productCopy = t(language).product;
  const parts: string[] = [];
  if (variant.size && variant.size !== 'ONE') {
    parts.push(variant.sizeName?.[language] || variant.sizeName?.en || productCopy.sizes[variant.size] || variant.size);
  }
  if (variant.color) parts.push(variant.colorName?.[language] || variant.colorName?.en || variant.color);
  if (variant.weight) parts.push(`${variant.weight} gr`);
  if (variant.customization === 'branded') {
    const sides = variant.sideNames?.[language] ?? variant.sideNames?.en ?? variant.customizationSides ?? [];
    parts.push(sides.length ? `${copy.customizedLine}: ${sides.join(', ')}` : copy.customizedLine);
  }
  return parts.join(' · ');
}

/** The part of the configuration the server stores and prices from. */
export function quotationVariant(variant?: QuoteDraftVariant): QuotationItemVariant | undefined {
  if (!variant) return undefined;
  const { sku, size, color, weight, customization, customizationSides } = variant;
  if (!sku && !size && !color && !weight && !customization) return undefined;
  return { sku, size, color, weight, customization, customizationSides };
}
