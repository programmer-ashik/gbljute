import { slugify } from '@/utils';
import type { ProductFormValues } from './productForm.helpers';

type Variant = ProductFormValues['variants'][number];

export function suggestedSlug(title: string, variant?: Variant): string {
  const color = variant?.color?.trim() || '';
  const dimensions = variant?.dimensions?.trim() ||
    (variant?.widthCm && variant?.heightCm
      ? `${variant.widthCm}x${variant.heightCm}${variant.depthCm ? `x${variant.depthCm}` : ''}cm`
      : variant?.size || '');
  return [slugify(title), slugify(color), slugify(dimensions)].filter(Boolean).join('-').slice(0, 180);
}

export function suggestedSku(title: string, variant?: Variant, index = 0): string {
  const base = slugify(title).toUpperCase();
  if (!base) return '';
  const parts = [base, variant && slugify(variant.color || 'NATURAL').toUpperCase(), variant?.size, variant && String(index + 1).padStart(2, '0')].filter(Boolean);
  return parts.join('-').slice(0, 50).replace(/-$/, '');
}

export function suggestedVariantIdentities(baseCode: string, variants: Variant[]): Array<{ itemCode: string; slug: string }> {
  const usedCodes = new Set<string>();
  const usedSlugs = new Set<string>();
  return variants.map((variant, index) => {
    const letters = variant.color.toUpperCase().replace(/[^A-Z]/g, '');
    const preferred = letters.slice(0, 2).padEnd(2, 'X');
    const suffixes = [preferred, ...Array.from({ length: 676 }, (_, i) =>
      String.fromCharCode(65 + Math.floor(i / 26), 65 + i % 26)).filter((suffix) => suffix !== preferred)];
    const itemCode = /^[A-Z]{4}-[0-9]{3}$/.test(baseCode)
      ? suffixes.map((suffix) => `${baseCode}-${suffix}`).find((code) => !usedCodes.has(code)) ?? ''
      : '';
    if (itemCode) usedCodes.add(itemCode);
    const candidate = slugify(`${variant.color}-${variant.dimensions || variant.size}`) || `variant-${index + 1}`;
    const slug = usedSlugs.has(candidate) ? `${candidate}-${index + 1}` : candidate;
    usedSlugs.add(slug);
    return { itemCode, slug };
  });
}
