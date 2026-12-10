import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WholesalePage } from '@/views/WholesalePage';
import { getRequestLanguage } from '@/lib/language';
import { t } from '@/i18n/dictionary';
import { SITE_URL } from '@/utils/constants';

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  const copy = t(language);
  return {
    title: copy.wholesale.title,
    description: copy.wholesale.intro,
    alternates: { canonical: `${SITE_URL}/wholesale` },
    openGraph: {
      title: copy.wholesale.title,
      description: copy.wholesale.intro,
      url: `${SITE_URL}/wholesale`,
    },
  };
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <WholesalePage />
    </Suspense>
  );
}
