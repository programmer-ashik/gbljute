import type { Metadata } from 'next';
import { HomePage } from '@/views/HomePage';
import { fetchBestSellers } from '@/lib/catalog';
import { fetchCmsContent } from '@/lib/cms';
import { fetchHomeFamilies } from '@/lib/homeFamilies';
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
  const [sellers, cms, families] = await Promise.all([
    fetchBestSellers(language, 8),
    fetchCmsContent(language),
    fetchHomeFamilies(language),
  ]);

  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <HomePage sellers={sellers} cms={cms} families={families} />
    </>
  );
}
