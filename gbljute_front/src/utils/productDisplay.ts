import type { Language, Product, ProductRef, ProductSize, ProductVariant } from '@/types';

export const SIZE_DIMENSIONS_CM: Record<ProductSize, string> = {
  S: '30x40x12',
  M: '35x48x16',
  L: '40x58x20',
  XL: '45x65x25',
  ONE: '40x58x20',
};

export type ProductBoxSize = { length: number; width: number; height: number };

export function hasCompleteBox(
  box?: { length?: number; width?: number; height?: number } | null,
): box is ProductBoxSize {
  return Boolean(
    box &&
      Number(box.length) > 0 &&
      Number(box.width) > 0 &&
      Number(box.height) > 0,
  );
}

/** Parse strings like `40x58x20`, `40 × 58 × 20 cm`, `D:40x58x20`. */
export function parseCmTriple(raw?: string | null): ProductBoxSize | undefined {
  if (!raw) return undefined;
  const nums = String(raw)
    .replace(/,/g, '.')
    .match(/(\d+(?:\.\d+)?)/g);
  if (!nums || nums.length < 3) return undefined;
  const length = Number(nums[0]);
  const width = Number(nums[1]);
  const height = Number(nums[2]);
  if (length <= 0 || width <= 0 || height <= 0) return undefined;
  return { length, width, height };
}

export function resolveVariantBoxSize(
  variant?: Pick<
    ProductVariant,
    'widthCm' | 'heightCm' | 'depthCm' | 'dimensions' | 'size'
  > | null,
): ProductBoxSize | undefined {
  if (!variant) return undefined;
  const fromDimensions = parseCmTriple(variant.dimensions);
  if (fromDimensions) return fromDimensions;
  const depthFromSize = variant.size ? parseCmTriple(SIZE_DIMENSIONS_CM[variant.size]) : undefined;
  if (Number(variant.widthCm) > 0 && Number(variant.heightCm) > 0) {
    const height = Number(variant.depthCm) > 0 ? Number(variant.depthCm) : depthFromSize?.height ?? 0;
    if (height > 0) {
      return {
        length: Number(variant.widthCm),
        width: Number(variant.heightCm),
        height,
      };
    }
  }
  return depthFromSize;
}

/** Carton / product size from the Product model: boxSize, then variant L×W×H, then size code. */
export function resolveProductBoxSize(product: Product): ProductBoxSize | undefined {
  if (hasCompleteBox(product.boxSize)) {
    return {
      length: Number(product.boxSize.length),
      width: Number(product.boxSize.width),
      height: Number(product.boxSize.height),
    };
  }
  const variants = product.variants ?? [];
  const primary = variants.find((item) => item.isPrimary) ?? variants[0];
  return resolveVariantBoxSize(primary);
}

export function resolveProductUnitsPerBox(product: Product): number | undefined {
  const units = product.unitsPerBox ?? product.boxPricing?.unitsPerBox;
  return units && units > 0 ? units : undefined;
}

export const GRAMMAGE_OPTIONS = ['120gr', '140gr', '170gr'] as const;
export type GrammageOption = (typeof GRAMMAGE_OPTIONS)[number];

export function catalogRefId(value: ProductRef | null | undefined): string {
  if (!value) return '';
  return typeof value === 'string' ? value : value._id;
}

export function catalogRefName(
  value: ProductRef | null | undefined,
  fallback = '',
): string {
  if (!value) return fallback;
  if (typeof value === 'string') return fallback;
  return value.name?.trim() || fallback;
}

export function isToteCustomizerProduct(product: Product): boolean {
  const haystack = [
    product.name,
    product.slug,
    product.slugPath,
    product.localizedName,
    product.categoryName,
    product.translations?.title?.en,
    product.translations?.title?.es,
    product.translations?.en?.name,
    product.translations?.es?.name,
    catalogRefName(product.category),
    catalogRefName(product.subcategory),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return /tote|shopper|bolso|bolsa|bandolera|\bbags?\b/.test(haystack);
}

export function productDimensionsLabel(size?: ProductSize | ''): string {
  const key: ProductSize = size && size in SIZE_DIMENSIONS_CM ? size : 'L';
  return `${SIZE_DIMENSIONS_CM[key]} (cm)`;
}

export function defaultGrammage(product: Product): GrammageOption {
  const haystack = `${product.description} ${product.name}`.toLowerCase();
  const match = haystack.match(/\b(120|140|170)\s*(gr|g\/m|g\/m²|gsm)\b/);
  if (match?.[1] === '120') return '120gr';
  if (match?.[1] === '140') return '140gr';
  return '170gr';
}

export function fallbackDescription(language: Language): string {
  switch (language) {
    case 'es':
      return 'Bolsa ecológica de algodón/yute de 6 oz (170 g/m²), 100% biodegradable. Asa de cinta de algodón crudo de 55 cm de largo y 3,5 cm de ancho. Pensada para artículos voluminosos.';
    case 'nl':
      return 'Milieuvriendelijke katoen/jute tas van 6 oz (170 g/m²), 100% biologisch afbreekbaar. Hengsel van ruwe katoenen band, 55 cm lang en 3,5 cm breed. Gemaakt voor grote items.';
    case 'de':
      return 'Umweltfreundliche Baumwoll-/Jutetasche 6 oz (170 g/m²), 100% biologisch abbaubar. Henkel aus rohem Baumwollband, 55 cm lang und 3,5 cm breit. Für große Gegenstände.';
    case 'ar':
      return 'حقيبة قطن/جوت صديقة للبيئة 6 أونصات (170 غ/م²)، قابلة للتحلل 100%. مقبض شريط قطن خام بطول 55 سم وعرض 3.5 سم. مصممة للأغراض الكبيرة.';
    default:
      return 'Eco-friendly 6 oz cotton bag (170g/m²), 100% biodegradable. Raw cotton ribbon strap handle 55 cm long and 3.5 cm wide. Built for large items.';
  }
}

export function pickLocalized(
  text: Partial<Record<Language, string>> | string | undefined,
  language: Language,
): string {
  if (!text) return '';
  if (typeof text === 'string') return text;
  return (
    text[language] ||
    text.en ||
    text.es ||
    Object.values(text).find((value) => Boolean(value)) ||
    ''
  );
}

/**
 * Read only the active language value — no English/Spanish fallback.
 * Use for variant fields so missing de/ar/nl values do not override a
 * correctly localized product title/description with English copy.
 */
export function pickLocaleValue(
  text: Partial<Record<Language, string>> | string | undefined,
  language: Language,
): string {
  if (!text) return '';
  if (typeof text === 'string') return text.trim();
  return text[language]?.trim() || '';
}

/**
 * Like pickLocaleValue, but treats a locale string that is identical to
 * English as missing (common after failed auto-translate fill).
 */
export function pickTranslatedLocaleValue(
  text: Partial<Record<Language, string>> | string | undefined,
  language: Language,
): string {
  const value = pickLocaleValue(text, language);
  if (!value || language === 'en' || !text || typeof text === 'string') return value;
  const english = text.en?.trim() || '';
  if (english && value === english) return '';
  return value;
}

/**
 * Resolve a product display title for the active language with robust fallbacks
 * across both `translations.title` and legacy `translations.{lang}.name` shapes.
 */
export const getProductTitle = (
  product: { name?: string; translations?: Product['translations'] } | null | undefined,
  language: string = 'en',
): string => {
  if (!product) return '';
  const lang = language as Language;
  return (
    product.translations?.title?.[lang] ||
    product.translations?.[lang]?.name ||
    product.translations?.title?.en ||
    product.translations?.en?.name ||
    product.name ||
    ''
  );
};

export function productLocalizedTitle(product: Product, language: Language): string {
  return getProductTitle(product, language);
}

export function productLocalizedDescription(product: Product, language: Language): string {
  return (
    pickLocaleValue(product.translations?.description, language) ||
    product.translations?.[language]?.description?.trim() ||
    pickLocalized(product.translations?.description, language) ||
    product.description ||
    ''
  );
}

const SIZE_LABELS: Record<Language, Record<ProductSize, string>> = {
  en: { S: 'Small', M: 'Medium', L: 'Large', XL: 'Extra large', ONE: 'One size' },
  es: { S: 'Pequeño', M: 'Mediano', L: 'Grande', XL: 'Extra grande', ONE: 'Talla única' },
  nl: { S: 'Klein', M: 'Middel', L: 'Groot', XL: 'Extra groot', ONE: 'Eén maat' },
  de: { S: 'Klein', M: 'Mittel', L: 'Groß', XL: 'Extra groß', ONE: 'Einheitsgröße' },
  ar: { S: 'صغير', M: 'متوسط', L: 'كبير', XL: 'كبير جداً', ONE: 'مقاس واحد' },
};

export function variantSizeName(
  variant:
    | {
        size?: ProductSize;
        sizeName?: Partial<Record<Language, string>> | string;
      }
    | undefined,
  language: Language,
): string {
  if (!variant) return '';
  const fromMap = pickLocaleValue(variant.sizeName as Partial<Record<Language, string>> | undefined, language);
  if (fromMap) return fromMap;
  const size = variant.size;
  if (size && SIZE_LABELS[language]?.[size]) return SIZE_LABELS[language][size];
  return size ? String(size) : '';
}

export function variantDisplaySize(
  variant: {
    size?: ProductSize;
    sizeName?: Partial<Record<Language, string>> | string;
    dimensions?: string;
    widthCm?: number;
    heightCm?: number;
    depthCm?: number;
  } | undefined,
  _language?: Language,
): string {
  const dims = variantSizeLabel(variant)
    .replace(/\s*\(\s*cm\s*\)\s*$/i, '')
    .replace(/-?cm\s*$/i, '')
    .replace(/×/g, 'x')
    .replace(/\s+/g, '')
    .replace(/^D:/i, '')
    .replace(/-+$/g, '')
    .trim();
  if (dims) return `D:${dims}`;
  return '';
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function applyColorToCopy(text: string, colorNames: string[], nextColor: string): string {
  if (!text || !nextColor) return text;
  const names = [...new Set(colorNames.map((item) => item.trim()).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  let result = text;
  let replaced = false;
  for (const name of names) {
    if (name.toLowerCase() === nextColor.toLowerCase()) continue;
    const re = new RegExp(`\\b${escapeRegExp(name)}\\b`, 'gi');
    if (re.test(result)) {
      result = result.replace(re, nextColor);
      replaced = true;
    }
  }
  if (replaced) return result;
  const alreadyHasColor = names.some((name) =>
    new RegExp(`\\b${escapeRegExp(name)}\\b`, 'i').test(text),
  );
  return alreadyHasColor ? result : `${text} — ${nextColor}`.replace(/^ — /, nextColor);
}

export function variantSizeLabel(variant?: {
  dimensions?: string;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  size?: ProductSize;
}): string {
  if (!variant) return '';
  if (variant.dimensions?.trim()) {
    const raw = variant.dimensions.trim();
    return /\bcm\b/i.test(raw) ? raw : `${raw} (cm)`;
  }
  if (variant.widthCm && variant.heightCm) {
    const depth = variant.depthCm ? `x${variant.depthCm}` : '';
    return `${variant.widthCm}x${variant.heightCm}${depth} (cm)`;
  }
  return productDimensionsLabel(variant.size);
}

export function seoDimensionLabel(variant?: {
  dimensions?: string;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  size?: ProductSize;
}): string {
  const raw = variantSizeLabel(variant);
  if (!raw) return '';
  const withoutParens = raw.replace(/\s*\(\s*cm\s*\)\s*$/i, ' cm').trim();
  return /\bcm\b/i.test(withoutParens) ? withoutParens.replace(/\s+/g, ' ') : `${withoutParens} cm`;
}

export function buildVariantSeoTitle({
  variantTitle,
  productName,
  colorLabel,
  dimensions,
}: {
  variantTitle?: string;
  productName: string;
  colorLabel?: string;
  dimensions?: string;
}): string {
  const color = colorLabel?.trim() ?? '';
  const named = variantTitle?.trim() ?? '';
  const hasColor = (text: string) =>
    Boolean(color) && new RegExp(`\\b${escapeRegExp(color)}\\b`, 'i').test(text);

  let base = named;
  if (!base) {
    base = color && !hasColor(productName) ? `${productName} - ${color}` : productName;
  } else if (color && !hasColor(base)) {
    base = `${base} - ${color}`;
  }

  const dim = dimensions?.trim() ?? '';
  if (!dim) return base;
  const dimNeedle = dim.replace(/\s*cm$/i, '').trim();
  if (dimNeedle && base.toLowerCase().includes(dimNeedle.toLowerCase())) return base;
  return `${base} | ${dim}`;
}
