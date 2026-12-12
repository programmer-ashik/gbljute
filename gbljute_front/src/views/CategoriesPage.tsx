"use client";

import Link from "next/link";
import { useAppSelector } from "@/store";
import { useGetCategoryTreeQuery } from "@/services/api";
import { t } from "@/i18n/dictionary";
import { categoryDisplayName } from "@/utils/categoryDisplay";
import { categoryHref } from "@/utils/product";
import type { Category } from "@/types";

function descendants(children: Category[]): Category[] {
  return children.flatMap((child) => [child, ...descendants(child.children ?? [])]);
}

export function CategoriesPage({ categories: initialCategories }: { categories: Category[] }) {
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const { data: treeData } = useGetCategoryTreeQuery();
  const categories = (treeData?.data ?? initialCategories).filter((item) => !item.parentCategory);

  return (
    <main className="bg-white text-ink">
      <header className="mx-auto max-w-7xl px-6 pb-10 pt-14">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">{copy.nav.shop}</p>
        <h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">{copy.categoriesPage.title}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-muted">{copy.categoriesPage.subtitle}</p>
      </header>

      {categories.length === 0 ? (
        <p className="mx-auto max-w-7xl px-6 pb-20 text-ink-muted">{copy.catalog.empty}</p>
      ) : (
        <div className="mx-auto max-w-7xl space-y-16 px-6 pb-20">
          {categories.map((parent) => {
            const children = descendants(parent.children ?? []);
            const parentName = categoryDisplayName(parent, language);
            return (
              <section key={parent._id} aria-labelledby={`category-${parent._id}`} className="border-t border-line pt-8">
                <div className="grid gap-7 rounded-2xl bg-[#f6ecdf] p-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:items-center sm:p-8">
                  <Link href={categoryHref(parent)} className="group block overflow-hidden rounded-xl bg-[#e9e8f1]">
                    {parent.image ? (
                      <img src={parent.image} alt={parentName} className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center p-6 text-center font-display text-2xl">{parentName}</div>
                    )}
                  </Link>
                  <div>
                    <h2 id={`category-${parent._id}`} className="font-display text-3xl font-semibold sm:text-4xl">
                      <Link href={categoryHref(parent)} className="hover:underline">{parentName}</Link>
                    </h2>
                    {parent.description ? <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-muted">{parent.description}</p> : null}
                    <Link href={categoryHref(parent)} className="mt-6 inline-flex rounded bg-ink px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-sage-dark">
                      {copy.categoriesPage.viewProducts} →
                    </Link>
                  </div>
                </div>

                {children.length > 0 && (
                  <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {children.map((child) => {
                      const name = categoryDisplayName(child, language);
                      return (
                        <Link key={child._id} href={categoryHref(parent, child)} className="group flex items-center gap-4 rounded-xl border border-line bg-white p-3 transition hover:border-sage-dark hover:shadow-sm">
                          {child.image ? (
                            <img src={child.image} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                          ) : (
                            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-[#f6ecdf] font-display text-2xl text-ink/60">{name.charAt(0)}</span>
                          )}
                          <span className="min-w-0">
                            <span className="block font-semibold leading-snug group-hover:underline">{name}</span>
                            <span className="mt-1 block text-xs text-ink-muted">{copy.categoriesPage.viewProducts} →</span>
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
          <Link href="/products" className="inline-flex rounded border border-ink px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] hover:bg-ink hover:text-white">
            {copy.categoriesPage.shopAll} →
          </Link>
        </div>
      )}
    </main>
  );
}
