import type { Metadata } from 'next';
import { ProductsPage } from '@/views/ProductsPage';
import {
  fetchCategoryTree,
  fetchProducts,
  fetchSubCategories,
} from '@/lib/catalog';
import { getRequestLanguage } from '@/lib/language';
import { t } from '@/i18n/dictionary';
import { SITE_URL } from '@/utils/constants';

export const revalidate = 60;

type Search = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Search>;
}): Promise<Metadata> {
  const language = await getRequestLanguage();
  const copy = t(language);
  const params = await searchParams;
  const search = first(params.search);
  const title = search ? `${search} — ${copy.catalog.title}` : copy.catalog.title;
  return {
    title,
    description: copy.tagline,
    alternates: { canonical: `${SITE_URL}/products` },
    openGraph: { title, description: copy.tagline, url: `${SITE_URL}/products` },
  };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const language = await getRequestLanguage();
  const params = await searchParams;
  const category = first(params.category) ?? '';
  const subcategory = first(params.subcategory) ?? '';
  const search = first(params.search);
  const minPrice = first(params.minPrice);
  const maxPrice = first(params.maxPrice);
  const page = Number(first(params.page) ?? '1');

  const [catalog, categories, subcategories] = await Promise.all([
    fetchProducts(
      {
        page,
        limit: 12,
        category: subcategory ? undefined : category || undefined,
        subcategory: subcategory || undefined,
        search: search || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        discountActive: first(params.discountActive) === 'true',
        isCustomizable: first(params.customizable) === 'true' ? true : undefined,
        lang: language,
      },
      language,
    ),
    fetchCategoryTree(language),
    category ? fetchSubCategories(category, language) : Promise.resolve([]),
  ]);

  return (
    <ProductsPage
      catalog={catalog}
      categories={categories}
      subcategories={subcategories}
    />
  );
}
