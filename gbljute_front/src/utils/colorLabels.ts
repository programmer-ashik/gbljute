import type { Language } from '@/types';

/** Fallback color names when variant.colorName is missing for a locale. */
const COLOR_LABELS: Record<Language, Record<string, string>> = {
  en: {
    Natural: 'Natural',
    Brown: 'Brown',
    Black: 'Black',
    White: 'White',
    Green: 'Green',
    Blue: 'Blue',
  },
  es: {
    Natural: 'Natural',
    Brown: 'Marrón',
    Black: 'Negro',
    White: 'Blanco',
    Green: 'Verde',
    Blue: 'Azul',
  },
  nl: {
    Natural: 'Naturel',
    Brown: 'Bruin',
    Black: 'Zwart',
    White: 'Wit',
    Green: 'Groen',
    Blue: 'Blauw',
  },
  de: {
    Natural: 'Natur',
    Brown: 'Braun',
    Black: 'Schwarz',
    White: 'Weiß',
    Green: 'Grün',
    Blue: 'Blau',
  },
  ar: {
    Natural: 'طبيعي',
    Brown: 'بني',
    Black: 'أسود',
    White: 'أبيض',
    Green: 'أخضر',
    Blue: 'أزرق',
  },
};

export function localizeColorKey(color: string, language: Language): string {
  const key = color.trim();
  if (!key) return color;
  return (
    COLOR_LABELS[language]?.[key] ||
    COLOR_LABELS.en[key] ||
    color
  );
}
