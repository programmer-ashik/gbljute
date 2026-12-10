import type { Metadata } from 'next';
import { ImportCalculatorPage } from '@/views/ImportCalculatorPage';
import { getRequestLanguage } from '@/lib/language';
import { t } from '@/i18n/dictionary';
import { SITE_URL } from '@/utils/constants';

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  const copy = t(language);
  return {
    title: copy.importCalc.title,
    description: copy.importCalc.intro,
    alternates: { canonical: `${SITE_URL}/import-calculator` },
  };
}

export default function Page() {
  return <ImportCalculatorPage />;
}
