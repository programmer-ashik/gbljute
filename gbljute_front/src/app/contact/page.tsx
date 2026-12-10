import type { Metadata } from 'next';
import { ContactPage } from '@/views/ContactPage';
import { fetchCmsContent } from '@/lib/cms';
import { getRequestLanguage } from '@/lib/language';
import { t } from '@/i18n/dictionary';
import { SITE_URL } from '@/utils/constants';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  const copy = t(language);
  return {
    title: copy.contact.title,
    description: copy.contact.intro,
    alternates: { canonical: `${SITE_URL}/contact` },
    openGraph: {
      title: copy.contact.title,
      description: copy.contact.intro,
      url: `${SITE_URL}/contact`,
    },
  };
}

export default async function Page() {
  const language = await getRequestLanguage();
  const cms = await fetchCmsContent(language);
  return <ContactPage contact={cms?.contact ?? null} />;
}
