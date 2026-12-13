'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Category, Language, LocalizedText } from '@/types';
import { categoryHref } from '@/utils/product';
import { categoryDisplayName } from '@/utils/categoryDisplay';
import { LocaleText } from '@/components/i18n/LocaleText';

const panel = 'bg-canvas text-ink-muted shadow-none';

const itemClass =
  'flex w-full items-center gap-3 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted hover:bg-sand/60 hover:text-ink';

function categoryLabelTexts(category: Category): LocalizedText {
  return {
    en: category.translations?.en?.name || category.name || '',
    es: category.translations?.es?.name || category.translations?.en?.name || category.name || '',
    nl: category.translations?.nl?.name || category.translations?.en?.name || category.name || '',
    de: category.translations?.de?.name || category.translations?.en?.name || category.name || '',
    ar: category.translations?.ar?.name || category.translations?.en?.name || category.name || '',
  };
}

function CategoryIcon({ category }: { category: Category }) {
  if (!category.image) return null;
  return (
    <img
      src={category.image}
      alt=""
      className="h-7 w-7 shrink-0 rounded-full object-cover"
    />
  );
}

export function MegaMenu({
  open,
  categories,
  language = 'en',
  onNavigate,
}: {
  open: boolean;
  categories: Category[];
  language?: Language;
  onNavigate?: () => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(categories[0]?._id ?? null);

  useEffect(() => {
    if (!categories.some((item) => item._id === activeId)) {
      setActiveId(categories[0]?._id ?? null);
    }
  }, [activeId, categories]);

  const active = categories.find((item) => item._id === activeId) ?? categories[0];
  const children = Array.isArray(active?.children) ? active.children.filter(Boolean) : [];

  if (!categories.length) return null;

  return (
    <div
      className={`absolute inset-x-0 top-full z-50 w-full max-w-[100vw] transition duration-150 ${
        open
          ? 'visible translate-y-0 opacity-100'
          : 'invisible pointer-events-none -translate-y-1 opacity-0'
      }`}
    >
      <div className="h-3 bg-canvas" aria-hidden />
      <div className={`border-b border-t border-line ${panel}`}>
        <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-[280px_1fr]">
          <ul className="border-line lg:border-r">
            {categories.map((category) => {
              const selected = category._id === active?._id;
              const hasChildren = Array.isArray(category.children) && category.children.length > 0;
              return (
                <li key={category._id}>
                  <Link
                    href={categoryHref(category)}
                    onClick={onNavigate}
                    onMouseEnter={() => setActiveId(category._id)}
                    onFocus={() => setActiveId(category._id)}
                    className={`${itemClass} ${selected ? 'bg-sand/60 text-ink' : ''}`}
                  >
                    <CategoryIcon category={category} />
                    <span className="min-w-0 flex-1 truncate">
                      <LocaleText language={language} texts={categoryLabelTexts(category)} />
                    </span>
                    {hasChildren ? <span className="text-[10px]">›</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="min-h-40 bg-canvas px-8 py-6">
            {active ? (
              <>
                <Link
                  href={categoryHref(active)}
                  onClick={onNavigate}
                  className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-ink"
                >
                  <CategoryIcon category={active} />
                  <LocaleText language={language} texts={categoryLabelTexts(active)} />
                </Link>
                {children.length > 0 ? (
                  <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {children.map((child) => {
                      const nested = Array.isArray(child.children) ? child.children.filter(Boolean) : [];
                      return (
                        <div key={child._id}>
                          <Link
                            href={categoryHref(active, child)}
                            onClick={onNavigate}
                            className="text-xs font-semibold uppercase tracking-[0.16em] text-ink"
                          >
                            <LocaleText language={language} texts={categoryLabelTexts(child)} />
                          </Link>
                          {nested.length > 0 ? (
                            <ul className="mt-2 space-y-1">
                              {nested.map((item) => (
                                <li key={item._id}>
                                  <Link
                                    href={categoryHref(active, item)}
                                    onClick={onNavigate}
                                    className="block py-1 text-xs tracking-[0.04em] text-ink-muted hover:text-ink"
                                  >
                                    <LocaleText
                                      language={language}
                                      texts={categoryLabelTexts(item)}
                                    />
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-2 text-sm text-ink-muted">
                              {categoryDisplayName(child, language)}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-ink-muted">
                    {categoryDisplayName(active, language)}
                  </p>
                )}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
