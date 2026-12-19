import type { Language, Product, ProductRef, ProductShape } from '@/types';
import { LOCALE_INTL } from '@/i18n/locales';
import { isPlaceholderSize } from '@/utils/productDisplay';

/**
 * How a product's size is shown, by shape:
 *   round  Ø 33 × H 30 cm        (diameter is stored in Width)
 *   box    L 40 × W 30 × H 25 cm (Width × Depth × Height)
 *   bag    W 34 × H 60 × G 12 cm (gusset is stored in Depth)
 *   flat   60 × 90 cm            (rugs, mats: Width × Height)
 * Only sizes that are stored are shown; nothing is filled in.
 */

export interface SizeCm {
  w?: number;
  h?: number;
  d?: number;
}

const refSlug = (ref?: ProductRef | null) => (ref && typeof ref === 'object' ? ref.slug ?? '' : '');

/** The admin's choice, or a default from the category and subcategory. */
export function productShape(
  product: Pick<Product, 'shape' | 'category' | 'subcategory' | 'slugPath'>,
): ProductShape {
  if (product.shape) return product.shape;
  const slugs = [refSlug(product.category), refSlug(product.subcategory), ...(product.slugPath ?? '').split('/').slice(0, -1)]
    .join(' ')
    .toLowerCase();
  if (/rug|mat\b|mats|placemat|coaster|runner|floor/.test(slugs)) return 'flat';
  if (/tray/.test(slugs)) return 'box';
  if (/bag|sack|pouch|tote|\bwine|bottle|packaging|clutch|handbag/.test(slugs)) return 'bag';
  if (/sea-?grass|basket|planter|bucket/.test(slugs)) return 'round';
  return 'box';
}

/** Width, height and depth from the stored numbers, or from a text like "D:34x60" or "40 × 30 × 25 cm". */
export function sizeOf(item?: {
  widthCm?: number | null;
  heightCm?: number | null;
  depthCm?: number | null;
  dimensions?: string | null;
} | null): SizeCm {
  if (!item) return {};
  const positive = (value?: number | null) => (typeof value === 'number' && value > 0 ? value : undefined);
  const stored = { w: positive(item.widthCm), h: positive(item.heightCm), d: positive(item.depthCm) };
  if (stored.w || stored.h || stored.d) return stored;
  if (isPlaceholderSize(item.dimensions)) return {};
  const numbers = (item.dimensions ?? '')
    .replace(/(\d),(\d)/g, '$1.$2')
    .match(/\d+(?:\.\d+)?/g)
    ?.map(Number)
    .filter((value) => value > 0);
  if (!numbers?.length) return {};
  return { w: numbers[0], h: numbers[1], d: numbers[2] };
}

const LETTERS: Record<Language, { h: string; l: string; w: string; g: string }> = {
  en: { h: 'H', l: 'L', w: 'W', g: 'G' },
  es: { h: 'Al', l: 'La', w: 'An', g: 'F' },
  nl: { h: 'H', l: 'L', w: 'B', g: 'Z' },
  de: { h: 'H', l: 'L', w: 'B', g: 'S' },
  ar: { h: 'ارتفاع', l: 'طول', w: 'عرض', g: 'جانب' },
};

const LABELS: Record<Language, Record<ProductShape, string>> = {
  en: { round: 'Diameter × height', box: 'Size (L × W × H)', bag: 'Bag size (W × H × gusset)', flat: 'Size (W × L)' },
  es: { round: 'Diámetro × alto', box: 'Medidas (La × An × Al)', bag: 'Medidas del bolso (An × Al × fuelle)', flat: 'Medidas (An × La)' },
  nl: { round: 'Diameter × hoogte', box: 'Afmetingen (L × B × H)', bag: 'Tasmaat (B × H × zijvouw)', flat: 'Afmetingen (B × L)' },
  de: { round: 'Durchmesser × Höhe', box: 'Maße (L × B × H)', bag: 'Taschengröße (B × H × Seitenfalte)', flat: 'Maße (B × L)' },
  ar: { round: 'القطر × الارتفاع', box: 'المقاس (الطول × العرض × الارتفاع)', bag: 'مقاس الحقيبة (العرض × الارتفاع × الجانب)', flat: 'المقاس (العرض × الطول)' },
};

/** The label for the size line, e.g. "Diameter × height". */
export function shapeSizeLabel(shape: ProductShape, language: Language): string {
  return (LABELS[language] ?? LABELS.en)[shape];
}

/** "Ø 33 × H 30 cm", "L 40 × W 30 × H 25 cm", "W 34 × H 60 cm", "60 × 90 cm"; '' when no size is stored. */
export function formatShapeSize(shape: ProductShape, size: SizeCm, language: Language): string {
  const letters = LETTERS[language] ?? LETTERS.en;
  const number = (value: number) =>
    value.toLocaleString(LOCALE_INTL[language], { maximumFractionDigits: 1 });
  const part = (letter: string, value?: number) => (value ? `${letter} ${number(value)}` : '');
  let parts: string[];
  switch (shape) {
    case 'round': {
      const diameter = size.w ?? size.d;
      parts = [diameter ? `Ø ${number(diameter)}` : '', part(letters.h, size.h)];
      break;
    }
    case 'bag':
      parts = [part(letters.w, size.w), part(letters.h, size.h), part(letters.g, size.d)];
      break;
    case 'flat':
      parts = [size.w, size.h].map((value) => (value ? number(value) : ''));
      break;
    default:
      parts = [part(letters.l, size.w), part(letters.w, size.d), part(letters.h, size.h)];
  }
  const shown = parts.filter(Boolean);
  return shown.length ? `${shown.join(' × ')} cm` : '';
}
