'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Category, Language, LocalizedText } from '@/types';
import { categoryHref } from '@/utils/product';
import { LocaleText } from '@/components/i18n/LocaleText';

const allCategoriesLabel: Record<Language, string> = {
  en: 'All Categories', es: 'Todas las categorías', nl: 'Alle categorieën',
  de: 'Alle Kategorien', ar: 'جميع الفئات',
};

function categoryLabelTexts(category: Category): LocalizedText {
  return {
    en: category.translations?.en?.name || category.name || '',
    es: category.translations?.es?.name || category.translations?.en?.name || category.name || '',
    nl: category.translations?.nl?.name || category.translations?.en?.name || category.name || '',
    de: category.translations?.de?.name || category.translations?.en?.name || category.name || '',
    ar: category.translations?.ar?.name || category.translations?.en?.name || category.name || '',
  };
}

export function MegaMenu({ open, categories, language = 'en', onNavigate, placement = 'top' }: {
  open: boolean;
  categories: Category[];
  language?: Language;
  onNavigate?: () => void;
  placement?: 'top' | 'bottom';
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) setExpandedId(null);
  }, [open]);

  // The closed panel keeps its size (for the animation), so the wrapper must not catch clicks either.
  return <div className={`absolute left-1/2 z-50 w-[min(94vw,75rem)] -translate-x-1/2 ${placement === 'bottom' ? 'bottom-full' : 'top-full'} ${open ? '' : 'pointer-events-none'}`}>
    <div className={`origin-bottom transition-all duration-200 ease-out motion-reduce:transition-none ${open ? 'visible translate-y-0 scale-y-100 opacity-100' : 'invisible pointer-events-none translate-y-2 scale-y-95 opacity-0'}`}>
      <div className="max-h-[min(70vh,38rem)] overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-950 p-3 text-white shadow-2xl">
      <Link href="/categories" onClick={onNavigate} className="flex min-h-9 w-full items-center justify-between rounded-md px-4 text-sm font-semibold text-neutral-300 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{allCategoriesLabel[language]} <span aria-hidden>→</span></Link>
      <ul className="mt-1 grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {categories.map((category) => {
          const children = Array.isArray(category.children) ? category.children.filter(Boolean) : [];
          const expanded = expandedId === category._id;
          return <li key={category._id} className="min-w-0">
            <div className="flex min-h-9 items-center gap-0.5 px-2">
              <Link href={categoryHref(category)} onClick={onNavigate} className="min-w-0 rounded px-2 py-1.5 text-sm font-semibold leading-5 text-white hover:text-neutral-300 focus-visible:outline-2 focus-visible:outline-white">
                <LocaleText language={language} texts={categoryLabelTexts(category)} />
              </Link>
              {children.length > 0 ? <button type="button" aria-expanded={expanded} aria-label={`${expanded ? 'Hide' : 'Show'} ${categoryLabelTexts(category)[language] || category.name}`} onClick={() => setExpandedId(expanded ? null : category._id)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-neutral-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`transition-transform duration-200 motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6" /></svg>
              </button> : null}
            </div>
            {children.length > 0 ? <div className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`} inert={!expanded}>
              <div className="min-h-0 overflow-hidden">
                <ul className="grid px-2 pb-2">
                  {children.map((child) => (
                    <li key={child._id} className="min-w-0">
                      <Link href={categoryHref(category, child)} onClick={onNavigate} className="block rounded px-2 py-1 text-sm leading-5 text-neutral-300 hover:bg-white/10 hover:text-white"><LocaleText language={language} texts={categoryLabelTexts(child)} /></Link>
                    </li>
                  ))}
                </ul>
                </div>
                </div>
            : null}
          </li>;
        })}
      </ul>
    </div>
    </div>
    {placement === 'bottom' ? <div className="h-3" aria-hidden /> : null}
  </div>;
}
