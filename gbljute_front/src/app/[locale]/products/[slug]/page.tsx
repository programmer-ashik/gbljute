import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductDetailPage } from '@/views/ProductDetailPage';
import {
  fetchProductBySlug,
  fetchProductPaths,
  fetchRelatedProducts,
} from '@/lib/catalog';
import { JsonLd, productJsonLd } from '@/lib/json-ld';
import {
  buildProductMetadata,
  firstSearchParam,
} from '@/utils/productSeo';
import { isLocale, SUPPORTED_LOCALES } from '@/i18n/locales';

export const revalidate = 60;
export const dynamicParams = true;

type Search = Record<string, string | string[] | undefined>;

export async function generateStaticParams() {
  const paths = await fetchProductPaths(50);
  return SUPPORTED_LOCALES.flatMap((locale) =>
    paths
      .map((item) => item.slug)
      .filter((slug): slug is string => Boolean(slug))
      .map((slug) => ({ locale, slug })),
  );
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Search>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return { title: 'Product' };
  const query = await searchParams;
  const product = await fetchProductBySlug(slug, locale);
  if (!product) return { title: 'Product' };
  return buildProductMetadata(product, locale, {
    color: firstSearchParam(query.color),
    size: firstSearchParam(query.size),
  });
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Search>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const query = await searchParams;
  const product = await fetchProductBySlug(slug, locale);
  if (!product) notFound();

  const related = await fetchRelatedProducts(product._id, locale);
  const seoQuery = {
    color: firstSearchParam(query.color),
    size: firstSearchParam(query.size),
  };

  return (
    <>
      <JsonLd data={productJsonLd(product, locale, seoQuery)} />
      <ProductDetailPage
        key={`${locale}-${product._id}`}
        product={product}
        related={related}
        initialColor={seoQuery.color}
        initialSize={seoQuery.size}
      />
    </>
  );
}
