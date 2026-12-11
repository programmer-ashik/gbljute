'use client';

import { useAppSelector } from '@/store';

export default function CatalogueError({ reset }: { reset: () => void }) {
  const es = useAppSelector(state => state.locale.language) === 'es';
  return <main className="mx-auto max-w-4xl space-y-4 px-6 py-12">
    <h1 className="font-display text-2xl">{es ? 'No se pudo cargar el catálogo' : 'The catalogue could not be loaded'}</h1>
    <button type="button" className="rounded bg-ink px-4 py-2 text-canvas" onClick={reset}>{es ? 'Reintentar' : 'Try again'}</button>
  </main>;
}
