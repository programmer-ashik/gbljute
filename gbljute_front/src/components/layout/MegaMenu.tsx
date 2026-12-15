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

  return <div className={`absolute inset-x-0 z-50 w-full origin-bottom transition-all duration-200 ease-out motion-reduce:transition-none ${placement === 'bottom' ? 'bottom-full' : 'top-full'} ${open ? 'visible translate-y-0 scale-y-100 opacity-100' : 'invisible pointer-events-none translate-y-2 scale-y-95 opacity-0'}`}>
    <div className="max-h-[min(70vh,38rem)] overflow-y-auto rounded-lg border border-white/40 bg-canvas/90 p-2 text-ink shadow-2xl backdrop-blur-xl">
      <ul className="space-y-1">
        <li><Link href="/categories" onClick={onNavigate} className="flex min-h-12 items-center justify-between rounded-md bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">{allCategoriesLabel[language]} <span aria-hidden>→</span></Link></li>
        {categories.map((category) => {
          const children = Array.isArray(category.children) ? category.children.filter(Boolean) : [];
          const expanded = expandedId === category._id;
          return <li key={category._id} className="rounded-md border border-line/70 bg-white/90">
            <div className="flex min-h-12 items-center gap-2 px-2">
              <Link href={categoryHref(category)} onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-3 rounded px-2 py-2 text-sm font-semibold hover:text-sage-dark focus-visible:outline-2 focus-visible:outline-sage-dark">
                {category.image ? <img src={category.image} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" /> : null}
                <span className="truncate"><LocaleText language={language} texts={categoryLabelTexts(category)} /></span>
              </Link>
              {children.length > 0 ? <button type="button" aria-expanded={expanded} aria-label={`${expanded ? 'Hide' : 'Show'} ${categoryLabelTexts(category)[language] || category.name}`} onClick={() => setExpandedId(expanded ? null : category._id)} className="rounded px-3 py-2 text-lg text-ink-muted hover:bg-sand/60 focus-visible:outline-2 focus-visible:outline-sage-dark">
                <span aria-hidden className={`inline-block transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}>⌄</span>
              </button> : null}
            </div>
            {children.length > 0 ? <div className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`} inert={!expanded}>
              <div className="min-h-0 overflow-hidden">
                <ul className="grid gap-2 border-t border-line/70 p-3 sm:grid-cols-2">
                  {children.map((child) => {
                    const nested = Array.isArray(child.children) ? child.children.filter(Boolean) : [];
                    return <li key={child._id} className="min-w-0 rounded bg-canvas p-2">
                      <Link href={categoryHref(category, child)} onClick={onNavigate} className="block text-sm font-medium hover:text-sage-dark"><LocaleText language={language} texts={categoryLabelTexts(child)} /></Link>
                      {nested.length > 0 ? <ul className="mt-2 space-y-1 border-l border-line pl-3">
                        {nested.map((item) => <li key={item._id}><Link href={categoryHref(category, item)} onClick={onNavigate} className="block py-1 text-xs text-ink-muted hover:text-ink"><LocaleText language={language} texts={categoryLabelTexts(item)} /></Link></li>)}
                      </ul> : null}
                    </li>;
                  })}
                </ul>
              </div>
            </div> : null}
          </li>;
        })}
      </ul>
    </div>
    {placement === 'bottom' ? <div className="h-3" aria-hidden /> : null}
  </div>;
}
