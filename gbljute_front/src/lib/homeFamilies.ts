import { SERVER_API_BASE_URL } from '@/utils/constants';

export type HomeFamily = {
  slug: string;
  name: string;
  description: string;
  image?: string;
  count: number;
};

type ParentCategory = {
  slug: string;
  name: string;
  description?: string;
  image?: string;
  images?: string[];
};
type CatalogueItem = {
  image?: string;
  images?: string[];
  variants?: { image?: string; images?: string[] }[];
};

async function getJson<T>(path: string, language: string): Promise<T | null> {
  try {
    const response = await fetch(`${SERVER_API_BASE_URL}${path}`, {
      next: { revalidate: 300 },
      headers: { 'x-language': language },
    });
    return response.ok ? (await response.json()) as T : null;
  } catch {
    return null;
  }
}

const firstImage = (item?: CatalogueItem) =>
  item?.image || item?.images?.[0] ||
  item?.variants?.find((variant) => variant.image || variant.images?.[0])?.image ||
  item?.variants?.find((variant) => variant.images?.[0])?.images?.[0] || '';

/** Active parent categories, ordered and localized by the category API. */
export async function fetchHomeFamilies(language: string): Promise<HomeFamily[]> {
  const tree = await getJson<{ data?: ParentCategory[] }>('/categories/tree', language);
  const parents = Array.isArray(tree?.data) ? tree.data : [];
  return Promise.all(parents.map(async (category) => {
    const catalogue = await getJson<{ total?: number; data?: CatalogueItem[] }>(
      `/catalogue?category=${encodeURIComponent(category.slug)}&limit=1`, language,
    );
    return {
      slug: category.slug,
      name: category.name,
      description: category.description || '',
      image: category.image || category.images?.[0] || firstImage(catalogue?.data?.[0]),
      count: catalogue?.total ?? 0,
    };
  }));
}
