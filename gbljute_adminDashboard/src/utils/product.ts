import type { Product, ProductImage, ProductRef } from '@/types';

export const PRODUCT_SIZES = ['S', 'M', 'L', 'XL', 'ONE'] as const;

export function refId(value: ProductRef | null | undefined): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return String(value._id);
}

export function productDisplayName(product: Product): string {
  return (
    product.localizedName ||
    product.translations?.en?.name ||
    product.name ||
    'Untitled product'
  );
}

export function productImageSrc(image: string | ProductImage | undefined): string | undefined {
  if (!image) return undefined;
  return typeof image === 'string' ? image : image.url;
}

export function productCategoryLabel(product: Product): string {
  if (product.categoryName) return product.categoryName;
  if (product.category && typeof product.category === 'object' && product.category.name) {
    return product.category.name;
  }
  return '—';
}

export function formatPrice(value: number | undefined): string {
  if (value === undefined || Number.isNaN(value)) return '—';
  return `€${value.toFixed(2)}`;
}
