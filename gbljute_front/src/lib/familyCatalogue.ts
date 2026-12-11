import { SERVER_API_BASE_URL } from '@/utils/constants';
import { getRequestLanguage } from '@/lib/language';

export type CatalogueProduct = {
  id: string; name: string; category?: string; image?: string; moq?: number;
  materials?: string; hsCode?: string; leadTimeDays?: number; description?: string; specifications?: string; packaging?: string; care?: string; gsm?: number; origin?: string; customizable?: boolean; featured?: boolean; images?: string[]; family?: string;
  siblingVariants?: {sku:string;color?:string;size?:string}[];
  variants: { sku: string; image?: string; weightKg?: number; specifications?: string; color?: string; size?: string; widthCm?: number; heightCm?: number;
    depthCm?: number; attributes: Record<string, string> }[];
};
export type CatalogueResult = {
  data: CatalogueProduct[]; total: number; page: number; limit: number;
  canonicalCategory?: string; familyCounts?: Record<string,number>; facets?: Record<string,string[]>;
  categories: { slug: string; name: string; family?: string; depth: number }[];
  fields: { key: string; label: string }[];
};
export async function catalogueFetch<T>(suffix: string): Promise<T | null> {
  const language = await getRequestLanguage();
  const response = await fetch(SERVER_API_BASE_URL + '/catalogue' + suffix,
    { cache: 'no-store', headers: { 'x-language': language } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Catalogue unavailable');
  return response.json() as Promise<T>;
}
