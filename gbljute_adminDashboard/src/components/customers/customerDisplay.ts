import type { CatalogRef } from '@/types';
import { productImageSrc } from '@/utils/product';

export function personName(value: string | { name?: string; email?: string } | undefined): string {
  if (!value) return '—';
  if (typeof value === 'string') return value;
  return value.name || value.email || '—';
}

export function personEmail(value: string | { email?: string } | undefined): string {
  if (!value || typeof value === 'string') return '—';
  return value.email || '—';
}

export function personId(value: string | { _id: string } | undefined): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value._id;
}

export function catalogName(value: string | { name?: string; sku?: string } | null | undefined): string {
  if (!value) return 'Unavailable product';
  if (typeof value === 'string') return value;
  return value.name || value.sku || 'Unavailable product';
}

export function catalogImage(value: string | CatalogRef | null | undefined): string | undefined {
  if (!value || typeof value === 'string' || !value.images?.length) return undefined;
  return productImageSrc(value.images[0]);
}

export function cartValue(items: Array<{ price: number; quantity: number }>): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}
