import { SERVER_API_BASE_URL } from '@/utils/constants';
import { getRequestLanguage } from '@/lib/language';

export type CatalogueProduct = {
  id: string; name: string; itemCode?: string; category?: string; image?: string; moq?: number;
  materials?: string; hsCode?: string; leadTimeDays?: number; description?: string; specifications?: string; packaging?: string; care?: string; gsm?: number; origin?: string; customizable?: boolean; featured?: boolean; images?: string[]; family?: string; bookCategory?: string;
  siblingVariants?: {sku:string;color?:string;size?:string}[];
  /** Sets only: "Set of 3, nested" and one row per piece (L, M, S or the admin's name). */
  unitType?: string; setShort?: string;
  setPieces?: { size: string; widthCm?: number; heightCm?: number; depthCm?: number; weightKg?: number; sizeText?: string }[];
  /** round, box, bag or flat, and the size label for it ("Diameter × height"…). */
  shape?: 'round' | 'box' | 'bag' | 'flat'; sizeLabel?: string;
  variants: { sku: string; title?: string; image?: string; images?: string[]; stockStatus?: 'in_stock' | 'inquire'; weightKg?: number; specifications?: string; color?: string; size?: string; widthCm?: number; heightCm?: number;
    depthCm?: number; /** Written for the product's shape, e.g. "Ø 33 × H 30 cm". */ sizeText?: string; attributes: Record<string, string> }[];
};
export type CatalogueResult = {
  data: CatalogueProduct[]; total: number; page: number; limit: number;
  canonicalCategory?: string; familyCounts?: Record<string,number>; facets?: Record<string,string[]>;
  categories: { slug: string; name: string; family?: string; depth: number }[];
  fields: { key: string; label: string }[];
};
export type CatalogueTemplate = {
  coverTitle: string; coverSubtitle: string; introduction: string; serviceTitle: string; serviceText: string;
  backTitle: string; backText: string; backContactLine: string; backLinkLabel: string;
  selectedCategories: string[]; accentColor: string;
};
export type CategoryTreeNode = { slug: string; name: string; children?: CategoryTreeNode[] };
export async function categoryTreeFetch(): Promise<CategoryTreeNode[] | null> {
  try {
    const language = await getRequestLanguage();
    const response = await fetch(SERVER_API_BASE_URL + '/categories/tree',
      { cache: 'no-store', headers: { 'x-language': language } });
    if (!response.ok) return null;
    const payload = await response.json() as { data?: CategoryTreeNode[] };
    return Array.isArray(payload.data) ? payload.data : null;
  } catch { return null; }
}
export const defaultCatalogueTemplate: CatalogueTemplate = {
  coverTitle: 'E-Catalogue', coverSubtitle: 'Jute and seagrass collection',
  introduction: 'Explore the published product families and their available specifications.',
  serviceTitle: 'Product options and customisation',
  serviceText: 'Contact our team to discuss product options and customisation.',
  backTitle: "Let's create together", backText: 'Contact our team to discuss the products and specifications for your project.',
  backContactLine: 'GBL Jute · Product enquiries', backLinkLabel: 'Contact us',
  selectedCategories: ['bags','tote-bags','rugs','seagrass-home-decor','jute-home-decor'], accentColor: '#223b33',
};
export async function catalogueTemplateFetch(): Promise<CatalogueTemplate> {
  try {
    const response = await fetch(SERVER_API_BASE_URL + '/catalogue/template', { cache: 'no-store' });
    if (!response.ok) return defaultCatalogueTemplate;
    return { ...defaultCatalogueTemplate, ...await response.json() as Partial<CatalogueTemplate> };
  } catch { return defaultCatalogueTemplate; }
}
export async function catalogueFetch<T>(suffix: string): Promise<T | null> {
  const language = await getRequestLanguage();
  let response: Response;
  try {
    response = await fetch(SERVER_API_BASE_URL + '/catalogue' + suffix,
      { cache: 'no-store', headers: { 'x-language': language } });
  } catch (error) {
    console.error('Catalogue API request failed', {
      apiOrigin: new URL(SERVER_API_BASE_URL).origin,
      reason: error instanceof Error ? error.message : String(error),
    });
    throw new Error('Catalogue unavailable');
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    console.error('Catalogue API returned an error', { status: response.status, apiOrigin: new URL(SERVER_API_BASE_URL).origin });
    throw new Error('Catalogue unavailable');
  }
  return response.json() as Promise<T>;
}
