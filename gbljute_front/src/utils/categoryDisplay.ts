import type { Category, Language, Product } from '@/types';

type NamedRef =
  | string
  | {
      _id?: string;
      name?: string;
      localizedName?: string;
      translations?: Category['translations'];
    }
  | null
  | undefined;

/**
 * Resolve a category / product-ref display name for the active language.
 * Prefer the translation map so toggling language updates labels from the
 * same tree payload without waiting on a refetch.
 */
export function categoryDisplayName(
  value: NamedRef | Category,
  language: Language,
  fallback = '',
): string {
  if (!value) return fallback;
  if (typeof value === 'string') return fallback || value;

  const translations = value.translations;
  const fromLang = translations?.[language]?.name?.trim();
  if (fromLang) return fromLang;

  // localizedName / name are request-localized; only trust them when the
  // active language matches English (or when no translation map exists).
  const english = translations?.en?.name?.trim() || '';
  const localized = value.localizedName?.trim() || '';
  const baseName = value.name?.trim() || '';

  if (language === 'en') {
    return localized || baseName || english || fallback;
  }

  // Avoid showing an English localizedName/name as if it were Dutch/German/etc.
  if (localized && localized !== english) return localized;
  if (baseName && baseName !== english) return baseName;

  return english || localized || baseName || fallback;
}

export function productCategoryLabel(
  product: Pick<Product, 'category' | 'categoryName' | 'localizedName'>,
  language: Language,
): string {
  return (
    categoryDisplayName(product.category, language, product.categoryName ?? '') ||
    product.localizedName ||
    product.categoryName ||
    ''
  );
}
