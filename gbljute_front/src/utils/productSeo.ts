import type { Metadata } from 'next';
import type { Language, Product, ProductImage, ProductVariant } from '@/types';
import { SITE_URL } from '@/utils/constants';
import { effectivePrice } from '@/utils/money';
import { localizedSeo, productCanonicalUrl, productHref, productImageSrc } from '@/utils/product';
import {
  applyColorToCopy,
  buildVariantSeoTitle,
  fallbackDescription,
  pickLocalized,
  productLocalizedDescription,
  productLocalizedTitle,
  seoDimensionLabel,
} from '@/utils/productDisplay';
import { DEFAULT_LOCALE, LOCALE_OG, SUPPORTED_LOCALES } from '@/i18n/locales';

export type ProductSeoQuery = {
  color?: string;
  size?: string;
};

const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

export const firstSearchParam = (
  value: string | string[] | undefined,
): string | undefined => {
  if (Array.isArray(value)) return value[0];
  return value;
};

export const stripUrlQuery = (url: string): string => {
  const withoutHash = url.split('#')[0] ?? url;
  const withoutQuery = withoutHash.split('?')[0] ?? withoutHash;
  if (withoutQuery.length > 1) {
    return withoutQuery.replace(/\/+$/, '');
  }
  return withoutQuery;
};

export const normalizeProductPath = (path: string): string => {
  let value = path.trim();
  try {
    value = decodeURIComponent(value);
  } catch {
    /* keep original */
  }
  value = stripUrlQuery(value);
  if (!value.startsWith('/')) value = `/${value}`;
  if (value.length > 1) value = value.replace(/\/+$/, '');
  return value;
};

export const canonicalProductUrl = (
  product: Product,
  locale: Language = DEFAULT_LOCALE,
): string => stripUrlQuery(productCanonicalUrl(product, locale));

export const canonicalRedirectTarget = (
  currentPath: string,
  product: Product,
  locale: Language = DEFAULT_LOCALE,
): string | null => {
  const target = productHref(product, locale);
  if (!target) return null;
  if (normalizeProductPath(currentPath) === normalizeProductPath(target)) {
    return null;
  }
  return target;
};

const clampMeta = (value: string, max: number): string => {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
};

const variantColorLabel = (variant: ProductVariant | undefined, language: Language): string => {
  if (!variant) return '';
  return pickLocalized(variant.colorName, language) || variant.color || '';
};

const productBaseName = (product: Product, language: Language): string =>
  productLocalizedTitle(product, language);

const matchesNeedle = (value: string | undefined, needle: string): boolean =>
  Boolean(value && value.trim().toLowerCase() === needle);

export function resolveProductVariant(
  product: Product,
  query: ProductSeoQuery = {},
): ProductVariant | undefined {
  const variants = Array.isArray(product.variants) ? product.variants.filter(Boolean) : [];
  if (!variants.length) return undefined;
  const primary = variants.find((item) => item.isPrimary) ?? variants[0];
  const colorNeedle = query.color?.trim().toLowerCase();
  const sizeNeedle = query.size?.trim().toLowerCase();

  const colorMatch = (variant: ProductVariant) => {
    if (!colorNeedle) return true;
    return (
      matchesNeedle(variant.color, colorNeedle) ||
      matchesNeedle(variant.colorName?.en, colorNeedle) ||
      matchesNeedle(variant.colorName?.es, colorNeedle)
    );
  };

  const sizeMatch = (variant: ProductVariant) => {
    if (!sizeNeedle) return true;
    if (matchesNeedle(variant.size, sizeNeedle)) return true;
    const dimensions = seoDimensionLabel(variant).toLowerCase();
    return dimensions.includes(sizeNeedle);
  };

  return (
    variants.find((variant) => colorMatch(variant) && sizeMatch(variant)) ??
    variants.find((variant) => colorMatch(variant)) ??
    primary
  );
}

export function variantImageList(
  product: Product,
  variant?: ProductVariant,
): string[] {
  const seen = new Set<string>();
  const images: string[] = [];
  const push = (image: string | ProductImage | undefined) => {
    const src = productImageSrc(image);
    if (!src || seen.has(src)) return;
    seen.add(src);
    images.push(src);
  };

  (Array.isArray(variant?.images) ? variant.images : []).forEach(push);
  if (variant?.color) {
    (Array.isArray(product.images) ? product.images : [])
      .filter((image) => image && typeof image !== 'string' && image.color === variant.color)
      .forEach(push);
    const gallery = (Array.isArray(product.colorGalleries) ? product.colorGalleries : [])
      .find((item) => item?.color === variant.color);
    (Array.isArray(gallery?.images) ? gallery.images : []).forEach(push);
  }
  (Array.isArray(product.images) ? product.images : []).forEach(push);
  if (!images.length) {
    (Array.isArray(product.colorGalleries) ? product.colorGalleries : [])
      .forEach((gallery) => (Array.isArray(gallery?.images) ? gallery.images : []).forEach(push));
    (Array.isArray(product.variants) ? product.variants : [])
      .forEach((item) => (Array.isArray(item?.images) ? item.images : []).forEach(push));
  }
  return images;
}

export function toOgImageUrl(src: string): string {
  const marker = '/image/upload/';
  const index = src.indexOf(marker);
  if (index === -1) return src;
  if (src.includes('w_1200') && src.includes('h_630')) return src;
  return `${src.slice(0, index + marker.length)}c_fill,g_auto,w_${OG_WIDTH},h_${OG_HEIGHT},f_auto,q_auto/${src.slice(index + marker.length)}`;
}

export function dynamicOgImageUrl(params: {
  title: string;
  description?: string;
  kicker?: string;
  image?: string;
}): string {
  const search = new URLSearchParams();
  search.set('title', params.title.slice(0, 120));
  if (params.description) search.set('description', params.description.slice(0, 180));
  if (params.kicker) search.set('kicker', params.kicker.slice(0, 40));
  if (params.image && /^https?:\/\//i.test(params.image)) {
    search.set('image', params.image);
  }
  return `${SITE_URL}/api/og?${search.toString()}`;
}

export function buildProductSeoTitle(
  product: Product,
  language: Language,
  variant?: ProductVariant,
): string {
  const color = variantColorLabel(variant, language);
  const dimensions = seoDimensionLabel(variant);
  const patterned = buildVariantSeoTitle({
    variantTitle: pickLocalized(variant?.title, language),
    productName: productBaseName(product, language),
    colorLabel: color,
    dimensions,
  });
  const stored =
    pickLocalized(product.translations?.seoTitle, language) ||
    localizedSeo(product.seo?.metaTitle, language, '');
  const title = patterned || stored || productBaseName(product, language);
  return clampMeta(title, TITLE_MAX);
}

export function buildProductMetaDescription(
  product: Product,
  language: Language,
  variant?: ProductVariant,
): string {
  const color = variantColorLabel(variant, language);
  const colorNames = (product.variants ?? []).flatMap((item) =>
    [item.color, item.colorName?.en, item.colorName?.es].filter(Boolean),
  ) as string[];
  const variantDescription = pickLocalized(variant?.description, language).trim();
  const baseDescription =
    productLocalizedDescription(product, language).trim() || fallbackDescription(language);
  const colored =
    variantDescription ||
    (color ? applyColorToCopy(baseDescription, colorNames, color) : baseDescription);
  const stored = localizedSeo(product.seo?.metaDescription, language, '');
  const dimensions = seoDimensionLabel(variant);
  const lead = [productBaseName(product, language), color, dimensions]
    .filter(Boolean)
    .join(' · ');
  const source = (stored || colored || lead).trim();
  return clampMeta(source, DESCRIPTION_MAX);
}

export function buildProductImageAlt(
  productName: string,
  color?: string,
  dimensions?: string,
  language: Language = 'en',
): string {
  const name = productName.trim();
  if (!color && !dimensions) return name;
  const connectors: Record<Language, string> = {
    en: 'in',
    es: 'en',
    nl: 'in',
    de: 'in',
    ar: 'بـ',
  };
  const connector = connectors[language] ?? 'in';
  const withColor = color ? `${name} ${connector} ${color}` : name;
  return dimensions ? `${withColor} - ${dimensions}` : withColor;
}

export function productHreflang(product: Product): Record<string, string> {
  const languages: Record<string, string> = {
    'x-default': canonicalProductUrl(product, 'en'),
  };
  for (const locale of SUPPORTED_LOCALES) {
    languages[locale] = canonicalProductUrl(product, locale);
  }
  return languages;
}

export function buildProductMetadata(
  product: Product,
  language: Language,
  query: ProductSeoQuery = {},
): Metadata {
  const variant = resolveProductVariant(product, query);
  const title = buildProductSeoTitle(product, language, variant);
  const description = buildProductMetaDescription(product, language, variant);
  const canonical = canonicalProductUrl(product, language);
  const images = variantImageList(product, variant);
  const photo = images[0] ? toOgImageUrl(images[0]) : undefined;
  const ogSrc = dynamicOgImageUrl({
    title,
    description,
    kicker: 'GBL JUTE',
    image: photo,
  });
  const alt = buildProductImageAlt(
    productBaseName(product, language),
    variantColorLabel(variant, language),
    seoDimensionLabel(variant),
    language,
  );
  const ogLocale = LOCALE_OG[language];
  const alternateLocale = SUPPORTED_LOCALES.filter((item) => item !== language).map(
    (item) => LOCALE_OG[item],
  );

  return {
    title: { absolute: title },
    description,
    keywords: product.seo?.keywords,
    robots: { index: true, follow: true },
    alternates: {
      canonical,
      languages: productHreflang(product),
    },
    openGraph: {
      type: 'website',
      locale: ogLocale,
      alternateLocale,
      title,
      description,
      url: canonical,
      images: [{ url: ogSrc, alt, width: OG_WIDTH, height: OG_HEIGHT }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogSrc],
    },
  };
}

export function buildProductJsonLd(
  product: Product,
  language: Language,
  query: ProductSeoQuery = {},
) {
  const variant = resolveProductVariant(product, query);
  const canonical = canonicalProductUrl(product, language);
  const images = variantImageList(product, variant);
  const name = buildProductSeoTitle(product, language, variant);
  const description = buildProductMetaDescription(product, language, variant);
  const sku = variant?.sku || product.sku;
  const prices = (product.variants ?? [])
    .map((item) => item.price)
    .filter((price) => typeof price === 'number' && price > 0);
  const selectedPrice = variant?.price || effectivePrice(product);
  const inStock = variant
    ? variant.stock > 0
    : Array.isArray(product.variants) && product.variants.length > 0
      ? product.variants.some((item) => item?.stock > 0)
      : product.stock > 0;
  const availability = inStock
    ? 'https://schema.org/InStock'
    : 'https://schema.org/OutOfStock';
  const lowPrice = prices.length ? Math.min(...prices) : selectedPrice;
  const highPrice = prices.length ? Math.max(...prices) : selectedPrice;
  const useAggregate = prices.length > 1 && lowPrice !== highPrice;

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description,
    sku,
    image: images.length ? images : undefined,
    url: canonical,
    inLanguage: language,
    brand: { '@type': 'Brand', name: 'GBL Jute' },
    // Under the price lock pages are rendered without prices: publish no offer then.
    offers: !Number.isFinite(selectedPrice)
      ? undefined
      : useAggregate
      ? {
          '@type': 'AggregateOffer',
          priceCurrency: 'EUR',
          lowPrice: lowPrice.toFixed(2),
          highPrice: highPrice.toFixed(2),
          offerCount: prices.length,
          availability,
          url: canonical,
        }
      : {
          '@type': 'Offer',
          priceCurrency: 'EUR',
          price: selectedPrice.toFixed(2),
          availability,
          url: canonical,
          sku,
        },
    aggregateRating:
      product.totalReviews > 0
        ? {
            '@type': 'AggregateRating',
            ratingValue: product.averageRating,
            reviewCount: product.totalReviews,
          }
        : undefined,
  };
}
