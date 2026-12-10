import type { MetadataRoute } from 'next';
import { fetchProductPaths } from '@/lib/catalog';
import { fetchBlogs } from '@/lib/cms';
import { SITE_URL } from '@/utils/constants';
import { productLocaleHref, SUPPORTED_LOCALES } from '@/i18n/locales';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, posts] = await Promise.all([
    fetchProductPaths(200),
    fetchBlogs('en', 50),
  ]);
  const now = new Date();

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
