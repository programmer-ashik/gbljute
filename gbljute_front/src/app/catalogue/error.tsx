'use client';

import { useAppSelector } from '@/store';
import { catalogueText } from '@/i18n/catalogue';

export default function CatalogueError({ reset }: { reset: () => void }) {
  const language = useAppSelector(state => state.locale.language);
  return <main className="mx-auto max-w-4xl space-y-4 px-6 py-12">
    <h1 className="font-display text-2xl">{catalogueText(language, 'catalogueLoadError')}</h1>
    <button type="button" className="rounded bg-ink px-4 py-2 text-canvas" onClick={reset}>{catalogueText(language, 'retry')}</button>
  </main>;
}
