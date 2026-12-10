import type { Metadata } from 'next';
import { CategoriesPage } from '@/views/CategoriesPage';
import { fetchCategoryTree } from '@/lib/catalog';
import { getRequestLanguage } from '@/lib/language';
import { t } from '@/i18n/dictionary';
import { SITE_URL } from '@/utils/constants';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  const copy = t(language);
  return {
    title: copy.categoriesPage.title,
    description: copy.categoriesPage.subtitle,
    alternates: { canonical: `${SITE_URL}/categories` },
    openGraph: {
      title: copy.categoriesPage.title,
      description: copy.categoriesPage.subtitle,
      url: `${SITE_URL}/categories`,
    },
  };
}

export default async function Page() {
  const language = await getRequestLanguage();
  const categories = await fetchCategoryTree(language);
  return <CategoriesPage categories={categories} />;
}
