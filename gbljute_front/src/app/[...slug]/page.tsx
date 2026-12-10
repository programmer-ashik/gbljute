import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { resolveProductFromSlug } from '@/lib/catalog';
import { getRequestLanguage } from '@/lib/language';
import { isLocale } from '@/i18n/locales';
import { productHref } from '@/utils/product';
import { buildProductMetadata, firstSearchParam } from '@/utils/productSeo';

export const revalidate = 60;
export const dynamicParams = true;

type Search = Record<string, string | string[] | undefined>;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Search>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (slug.length === 1 && isLocale(slug[0] ?? '')) {
    return { title: 'GBL Jute' };
  }
  const query = await searchParams;
  const language = await getRequestLanguage();
  const product = await resolveProductFromSlug(slug, language);
  if (!product) {
    return { title: 'Product' };
  }
  return buildProductMetadata(product, language, {
    color: firstSearchParam(query.color),
    size: firstSearchParam(query.size),
  });
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  if (slug.length === 1 && isLocale(slug[0] ?? '')) {
    permanentRedirect('/');
  }
  const language = await getRequestLanguage();
  const product = await resolveProductFromSlug(slug, language);
  if (!product) notFound();
  permanentRedirect(productHref(product, language));
}
