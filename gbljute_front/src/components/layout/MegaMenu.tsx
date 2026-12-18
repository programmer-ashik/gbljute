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
      <div className="max-h-[min(70vh,38rem)] overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-950 p-4 text-white shadow-2xl">
      <Link href="/categories" onClick={onNavigate} className="flex min-h-12 w-full items-center justify-between rounded-md px-4 text-sm font-semibold text-neutral-300 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{allCategoriesLabel[language]} <span aria-hidden>→</span></Link>
      <ul className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {categories.map((category) => {
          const children = Array.isArray(category.children) ? category.children.filter(Boolean) : [];
          const expanded = expandedId === category._id;
          return <li key={category._id} className="min-w-0">
            <div className="flex min-h-12 items-center gap-2 px-2">
              <Link href={categoryHref(category)} onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-3 rounded px-2 py-2 text-sm font-semibold text-white hover:text-neutral-300 focus-visible:outline-2 focus-visible:outline-white">
                <span className="truncate"><LocaleText language={language} texts={categoryLabelTexts(category)} /></span>
              </Link>
              {children.length > 0 ?                             <button type="button" aria-expanded={expanded} aria-label={`${expanded ? 'Hide' : 'Show'} ${categoryLabelTexts(category)[language] || category.name}`} onClick={() => setExpandedId(expanded ? null : category._id)} className="rounded px-3 py-2 text-lg text-neutral-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white">
                <span aria-hidden className={`inline-block transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}>⌄</span>
              </button> : null}
            </div>
            {children.length > 0 ? <div className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`} inert={!expanded}>
              <div className="min-h-0 overflow-hidden">
                <ul className="grid gap-1 px-2 py-2">
                  {children.map((child) => (
                    <li key={child._id} className="min-w-0">
                      <Link href={categoryHref(category, child)} onClick={onNavigate} className="block rounded px-2 py-1.5 text-sm text-neutral-300 hover:bg-white/10 hover:text-white"><LocaleText language={language} texts={categoryLabelTexts(child)} /></Link>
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
