import { notFound, permanentRedirect } from 'next/navigation';
import { fetchProduct, fetchProductByPath, fetchProductBySlug } from '@/lib/catalog';
import { getRequestLanguage } from '@/lib/language';
import { productHref } from '@/utils/product';
import { canonicalRedirectTarget, normalizeProductPath } from '@/utils/productSeo';

export const revalidate = 60;

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const language = await getRequestLanguage();
  const path = slug
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    })
    .join('/');
  const last = slug[slug.length - 1];
  const leaf = last
    ? (() => {
        try {
          return decodeURIComponent(last);
        } catch {
          return last;
        }
      })()
    : '';
  const product =
    (await fetchProductByPath(path, language)) ??
    (leaf ? await fetchProductBySlug(leaf, language) : null) ??
    (await fetchProduct(path, language));
  if (!product) notFound();

  const target =
    canonicalRedirectTarget(`/product/${path}`, product, language) ??
    productHref(product, language);
  if (normalizeProductPath(target) === normalizeProductPath(`/product/${path}`)) {
    notFound();
  }
  permanentRedirect(target);
}
