import type { Metadata } from 'next';
import { HomePage } from '@/views/HomePage';
import { fetchBestSellers, fetchNewArrivals } from '@/lib/catalog';
import { fetchCmsContent } from '@/lib/cms';
import { getRequestLanguage } from '@/lib/language';
import { JsonLd, organizationJsonLd } from '@/lib/json-ld';
import { t } from '@/i18n/dictionary';
import { SITE_URL } from '@/utils/constants';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  const copy = t(language);
  const title = `${copy.brand} — ${copy.tagline}`;
  const description = copy.hero.slides[0]?.subtitle ?? copy.tagline;
  return {
    title,
    description,
    alternates: { canonical: SITE_URL },
    openGraph: {
      title,
      description,
      url: SITE_URL,
      type: 'website',
    },
  };
}

export default async function Page() {
  const language = await getRequestLanguage();
  const [arrivals, sellers, cms] = await Promise.all([
    fetchNewArrivals(language, 8),
    fetchBestSellers(language, 8),
    fetchCmsContent(language),
  ]);

  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <HomePage arrivals={arrivals} sellers={sellers} cms={cms} />
    </>
  );
}
