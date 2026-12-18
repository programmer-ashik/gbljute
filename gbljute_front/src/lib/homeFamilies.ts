import { SERVER_API_BASE_URL } from '@/utils/constants';
import type { FamilySlug } from '@/i18n/home';

export type HomeFamily = { slug: FamilySlug; image?: string; count: number };

export const FAMILY_ORDER: FamilySlug[] = [
  'bags',
  'tote-bags',
  'rugs',
  'seagrass-home-decor',
  'jute-home-decor',
];

type TreeNode = { slug: string; image?: string; children?: TreeNode[] };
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
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

const firstImage = (item?: CatalogueItem) =>
  item?.image ||
  item?.images?.[0] ||
  item?.variants?.find((variant) => variant.image || variant.images?.[0])?.image ||
  item?.variants?.find((variant) => variant.images?.[0])?.images?.[0] ||
  '';

/**
 * The five canonical product families for the home page: published product count
 * and an image (the family's category image, else its first published product's image).
 * Never throws; a family without data still renders as a plain tile.
 */
export async function fetchHomeFamilies(language: string): Promise<HomeFamily[]> {
  const [list, tree] = await Promise.all([
    getJson<{ familyCounts?: Record<string, number> }>('/catalogue?limit=1', language),
    getJson<{ data?: TreeNode[] }>('/categories/tree', language),
  ]);

  const categoryImages = new Map<string, string>();
  const walk = (nodes: TreeNode[] = []) => {
    for (const node of nodes) {
      if (node.image && FAMILY_ORDER.includes(node.slug as FamilySlug)) {
        categoryImages.set(node.slug, node.image);
      }
      walk(node.children);
    }
  };
  walk(tree?.data);

  const images = await Promise.all(
    FAMILY_ORDER.map(async (slug) => {
      const categoryImage = categoryImages.get(slug);
      if (categoryImage) return categoryImage;
      const result = await getJson<{ data?: CatalogueItem[] }>(
        `/catalogue?category=${encodeURIComponent(slug)}&limit=1`,
        language,
      );
      return firstImage(result?.data?.[0]);
    }),
  );

  return FAMILY_ORDER.map((slug, index) => ({
    slug,
    image: images[index],
    count: list?.familyCounts?.[slug] ?? 0,
  }));
}
