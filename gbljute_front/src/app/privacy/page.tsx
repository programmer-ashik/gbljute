import type { Metadata } from 'next';
import { PrivacyPage } from '@/views/PrivacyPage';
import { getRequestLanguage } from '@/lib/language';
import { t } from '@/i18n/dictionary';
import { SITE_URL } from '@/utils/constants';

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  const copy = t(language);
  return {
    title: copy.footer.privacy,
    description: copy.cookies.body,
    alternates: { canonical: `${SITE_URL}/privacy` },
  };
}

export default function Page() {
  return <PrivacyPage />;
}
