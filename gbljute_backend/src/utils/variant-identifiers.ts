import type { IProductVariant } from "../models/product.model.js";
import { slugify } from "./slug.js";

export const assignVariantIdentifiers = (variants: IProductVariant[], productCode: string): IProductVariant[] => {
  const base = /^[A-Z]{4}-[0-9]{3}$/.test(productCode) ? productCode : null;
  const usedCodes = new Set<string>();
  const usedSlugs = new Set<string>();
  return variants.map((variant, index) => {
    const letters = variant.color.toUpperCase().replace(/[^A-Z]/g, "");
    const preferred = letters.slice(0, 2).padEnd(2, "X");
    const suffixes = [preferred, ...Array.from({ length: 676 }, (_, i) =>
      String.fromCharCode(65 + Math.floor(i / 26), 65 + i % 26)).filter((suffix) => suffix !== preferred)];
    let itemCode = variant.itemCode;
    if (base && (!itemCode || !itemCode.startsWith(`${base}-`) || usedCodes.has(itemCode))) {
      itemCode = suffixes.map((suffix) => `${base}-${suffix}`).find((code) => !usedCodes.has(code));
    }
    if (itemCode) usedCodes.add(itemCode);
    const candidateSlug = slugify(`${variant.color}-${variant.dimensions || variant.size}`) || `variant-${index + 1}`;
    let slug = variant.slug || candidateSlug;
    if (usedSlugs.has(slug)) slug = `${candidateSlug}-${index + 1}`;
    usedSlugs.add(slug);
    return { ...variant, itemCode, slug };
  });
};

