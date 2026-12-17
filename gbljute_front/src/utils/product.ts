import type { Language, LocalizedText, Product, ProductImage, ProductRef } from '@/types';
import { SITE_URL } from '@/utils/constants';
import { DEFAULT_LOCALE, productLocaleHref, type AppLocale } from '@/i18n/locales';

export const productImageSrc = (
  image: string | ProductImage | null | undefined,
): string | undefined => {
  if (!image) return undefined;
  const src = typeof image === 'string' ? image : image.url;
  if (typeof src !== 'string') return undefined;
  const trimmed = src.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:' ? trimmed : undefined;
  } catch {
    return undefined;
  }
};

export const productImageAlt = (
  image: string | ProductImage | null | undefined,
  language: Language,
  fallback: string,
): string => {
  if (!image || typeof image === 'string') return fallback;
  return image.altText?.[language] || image.altText?.en || fallback;
};

export const localizedSeo = (
  text: LocalizedText | undefined,
  language: Language,
  fallback: string,
): string => text?.[language] || text?.en || fallback;

export const productImages = (product: Product): Array<string | ProductImage> => {
  if (Array.isArray(product.images)) return product.images.filter((image) => Boolean(productImageSrc(image)));
  return [];
};

const colorToken = (value?: string | null) => typeof value === 'string' ? value.trim().toLowerCase() : '';

const imageHasColor = (image: string | ProductImage) =>
  Boolean(image && typeof image === 'object' && typeof image.color === 'string' && image.color.trim());

/**
 * Build the PDP gallery: color-specific photos first, then untagged catalog
 * images so a selected swatch never hides the rest of the gallery.
 */
export const collectProductGallery = (
  product: Pick<Product, 'images' | 'colorGalleries' | 'variants'>,
  selectedColor?: string | null,
): Array<string | ProductImage> => {
  const seen = new Set<string>();
  const collected: Array<string | ProductImage> = [];
  const push = (image: string | ProductImage | undefined) => {
    if (!image) return;
    const key = productImageSrc(image);
    if (!key || seen.has(key)) return;
    seen.add(key);
    collected.push(image);
  };

  const catalog = Array.isArray(product.images) ? product.images : [];
  const variants = Array.isArray(product.variants) ? product.variants.filter(Boolean) : [];
  const galleries = Array.isArray(product.colorGalleries) ? product.colorGalleries.filter(Boolean) : [];
  const selected = colorToken(selectedColor);

  const aliases = new Set<string>();
  if (selected) {
    aliases.add(selected);
    for (const variant of variants) {
      const names = [
        variant.color,
        variant.colorName?.en,
        variant.colorName?.es,
        variant.colorName?.nl,
        variant.colorName?.de,
        variant.colorName?.ar,
      ].map(colorToken);
      if (names.includes(selected)) {
        names.filter(Boolean).forEach((name) => aliases.add(name));
      }
    }
  }

  const isSelectedColor = (value?: string | null) =>
    Boolean(selected) && aliases.has(colorToken(value));

  if (selected) {
    catalog
      .filter((image) => imageHasColor(image) && isSelectedColor((image as ProductImage).color))
      .forEach(push);
    galleries
      .filter((gallery) => isSelectedColor(gallery.color))
      .forEach((gallery) => (Array.isArray(gallery.images) ? gallery.images : []).forEach(push));
    variants
      .filter((variant) => isSelectedColor(variant.color))
      .forEach((variant) => (Array.isArray(variant.images) ? variant.images : []).forEach(push));
  }

  catalog.filter((image) => !imageHasColor(image)).forEach(push);

  if (!collected.length) {
    catalog.forEach(push);
    galleries.forEach((gallery) => (Array.isArray(gallery.images) ? gallery.images : []).forEach(push));
    variants.forEach((variant) => (Array.isArray(variant.images) ? variant.images : []).forEach(push));
  }

  return collected;
};

export const categoryIdOf = (value: Product['category']): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value._id;
};

export const catalogRefSlug = (
  value: ProductRef | { _id: string; slug?: string } | null | undefined,
): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value.slug || value._id;
};

export const categoryHref = (
  category?: ProductRef | { _id: string; slug?: string } | null,
  subcategory?: ProductRef | { _id: string; slug?: string } | null,
): string => {
  const cat = catalogRefSlug(category);
  if (!cat) return '/products';
  const sub = catalogRefSlug(subcategory);
  return sub
    ? `/products?category=${encodeURIComponent(cat)}&subcategory=${encodeURIComponent(sub)}`
    : `/products?category=${encodeURIComponent(cat)}`;
};

export const categoryNameOf = (
  value: Product['category'] | Product['subcategory'],
  fallback = '',
): string => {
  if (!value || typeof value === 'string') return fallback;
  return value.name?.trim() || fallback;
};

const asPathSegment = (value?: string | null): string => {
  if (!value || typeof value !== 'string') return '';
  return value.trim().replace(/^\/+|\/+$/g, '');
};

const leafSlug = (value?: string | null): string => {
  const path = asPathSegment(value);
  if (!path || path.includes('://')) return '';
  return path.includes('/') ? path.slice(path.lastIndexOf('/') + 1) : path;
};

export const productHref = (
  product: Pick<Product, '_id' | 'slug' | 'slugPath'> & {
    id?: string;
    seo?: { canonicalUrl?: string | null };
  },
  locale: Language = DEFAULT_LOCALE,
): string => {
  const slug =
    leafSlug(product.slug) ||
    leafSlug(product.slugPath) ||
    leafSlug(product.seo?.canonicalUrl);
  if (slug) return productLocaleHref(slug, locale as AppLocale);
  const id = product._id || product.id;
  return id ? `/${locale}/products/${id}` : '/products';
};

export const productCanonicalUrl = (
  product: Pick<Product, '_id' | 'slug' | 'slugPath' | 'seo'>,
  locale: Language = DEFAULT_LOCALE,
): string => {
  const path = productHref(product, locale);
  return `${SITE_URL}${path}`;
};

export const productItemCode = (product: {
  itemCode?: string;
  sku?: string;
}): string | undefined => {
  const value = (product.itemCode || product.sku || '').trim();
  return value || undefined;
};
