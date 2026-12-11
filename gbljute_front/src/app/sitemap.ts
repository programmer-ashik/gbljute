import type { MetadataRoute } from 'next';
import { fetchProductPaths } from '@/lib/catalog';
import { fetchBlogs } from '@/lib/cms';
import { catalogueFetch, type CatalogueResult } from '@/lib/familyCatalogue';
import { SITE_URL } from '@/utils/constants';
import { productLocaleHref, SUPPORTED_LOCALES } from '@/i18n/locales';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, posts] = await Promise.all([
    fetchProductPaths(200),
    fetchBlogs('en', 50),
  ]);
  const now = new Date();
  const catalogue = await catalogueFetch<CatalogueResult>('?limit=60').catch(() => null);

  return [
    { url: SITE_URL, lastModified: now, changeFrequency: 'daily', priority: 1 },
    {
      url: `${SITE_URL}/products`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/wholesale`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    { url: `${SITE_URL}/catalogue`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/catalogue/book`, lastModified: now, changeFrequency: 'daily', priority: 0.6 },
    ...(catalogue?.categories.filter(c=>c.family===c.slug).map(c=>({url:`${SITE_URL}/catalogue?category=${encodeURIComponent(c.slug)}`,lastModified:now,changeFrequency:'daily' as const,priority:0.7}))??[]),
    ...(catalogue?.data.flatMap(p=>p.variants).map(v=>({url:`${SITE_URL}/catalogue/variants/${encodeURIComponent(v.sku)}`,lastModified:now,changeFrequency:'daily' as const,priority:0.7}))??[]),
    ...posts.map((post) => ({
      url: `${SITE_URL}/blog/${post.slug}`,
      lastModified: post.publishedAt ? new Date(post.publishedAt) : now,
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    })),
    ...products.flatMap((product) => {
      const slug = product.slug || product.id;
      const languages = {
        'x-default': `${SITE_URL}${productLocaleHref(slug, 'en')}`,
        ...Object.fromEntries(
          SUPPORTED_LOCALES.map((locale) => [
            locale,
            `${SITE_URL}${productLocaleHref(slug, locale)}`,
          ]),
        ),
      };
      return SUPPORTED_LOCALES.map((locale) => ({
        url: `${SITE_URL}${productLocaleHref(slug, locale)}`,
        lastModified: now,
        changeFrequency: 'weekly' as const,
        priority: 0.8,
        alternates: { languages },
      }));
    }),
  ];
}
