import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { ProductDetailPage } from '@/views/ProductDetailPage';
import { fetchProduct, fetchProductBySlug, fetchRelatedProducts } from '@/lib/catalog';
import { getRequestLanguage } from '@/lib/language';
import { JsonLd, productJsonLd } from '@/lib/json-ld';
import {
  buildProductMetadata,
  canonicalRedirectTarget,
  firstSearchParam,
} from '@/utils/productSeo';

export const revalidate = 60;

type Search = Record<string, string | string[] | undefined>;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}): Promise<Metadata> {
  const { id } = await params;
  const query = await searchParams;
  const language = await getRequestLanguage();
  const product =
    (await fetchProduct(id, language)) ?? (await fetchProductBySlug(id, language));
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
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const language = await getRequestLanguage();
  const product =
    (await fetchProduct(id, language)) ?? (await fetchProductBySlug(id, language));
  if (!product) notFound();
console.log('product', product);
  const redirectTo = canonicalRedirectTarget(`/products/${id}`, product, language);
  if (redirectTo) {
    permanentRedirect(redirectTo);
  }

  const related = await fetchRelatedProducts(product._id, language);
  const seoQuery = {
    color: firstSearchParam(query.color),
    size: firstSearchParam(query.size),
  };

  return (
    <>
      <JsonLd data={productJsonLd(product, language, seoQuery)} />
      <ProductDetailPage
        key={product._id}
        product={product}
        related={related}
        initialColor={seoQuery.color}
        initialSize={seoQuery.size}
      />
    </>
  );
}
