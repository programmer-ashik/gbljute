import { SITE_URL } from '@/utils/constants';
import { buildProductJsonLd, type ProductSeoQuery } from '@/utils/productSeo';
import type { Language, Product } from '@/types';

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'GBL Jute',
    url: SITE_URL,
    description: 'Sustainable jute products for European homes and businesses.',
  };
}

export function productJsonLd(
  product: Product,
  language: Language,
  query: ProductSeoQuery = {},
) {
  return buildProductJsonLd(product, language, query);
}

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
