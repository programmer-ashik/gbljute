"use client";

import { usePriceAccess } from "@/hooks/usePriceAccess";
import { useMemo, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAppSelector } from "@/store";
import {
  useGetCategoryTreeQuery,
  useGetSubCategoriesQuery,
} from "@/services/api";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductGridSkeleton } from "@/components/product/ProductGridSkeleton";
import { FilterListbox } from "@/components/ui/FilterListbox";
import { SkeletonLoader } from "@/components/ui/SkeletonLoader";
import { t } from "@/i18n/dictionary";
import { categoryDisplayName } from "@/utils/categoryDisplay";
import { flattenCategoryDescendants } from "@/utils/categoryTree";
import type { Category, PaginatedResponse, Product } from "@/types";

const filterPanelEase = [0.22, 1, 0.36, 1] as const;

export function ProductsPage({
  catalog,
  categories: initialCategories,
  subcategories: initialSubcategories,
}: {
  catalog: PaginatedResponse<Product>;
  categories: Category[];
  subcategories: Category[];
}) {
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  // Price filters only make sense (and only work on the server) for viewers who see prices.
  const { canSee: canSeePrices } = usePriceAccess();

  const category = params.get("category") ?? "";
  const subcategory = params.get("subcategory") ?? "";
  const minPrice = params.get("minPrice");
  const maxPrice = params.get("maxPrice");
  const discountActive = params.get("discountActive") === "true";
  const customizableOnly = params.get("customizable") === "true";
  const page = Number(params.get("page") ?? "1");
  const activeFilterCount = [
    category,
    subcategory,
    minPrice,
    maxPrice,
    discountActive,
    customizableOnly,
  ].filter(Boolean).length;

  const { data: treeData, isLoading: categoriesLoading } =
    useGetCategoryTreeQuery();
  const categories = treeData?.data ?? initialCategories;
  const selectedCategory =
    categories.find(
      (item) => item.slug === category || item._id === category,
    ) ?? null;
  const selectedCategoryId = selectedCategory?._id ?? "";
  const { data: subData, isLoading: subcategoriesLoading } =
    useGetSubCategoriesQuery(
      { id: selectedCategoryId },
      { skip: !selectedCategoryId },
    );
  const subcategories = selectedCategoryId
    ? flattenCategoryDescendants(
        selectedCategory?.children ?? subData?.data ?? initialSubcategories,
      )
    : [];

  const products = catalog.data;
  const totalPages = Math.max(1, Math.ceil((catalog.total || 0) / 12));
  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([key, value]) => {
      if (!value) next.delete(key);
      else next.set(key, value);
    });
    if (!("page" in patch)) next.delete("page");
    const query = next.toString();
    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname);
    });
  };

  const selectedCategoryName = useMemo(() => {
    const match = categories.find(
      (item) => item.slug === category || item._id === category,
    );
    return match ? categoryDisplayName(match, language) : undefined;
  }, [categories, category, language]);

  return (
    <section className='mx-auto max-w-7xl px-6 py-14'>
      {/* <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">
        {copy.nav.shop}
      </p> */}
      <h1 className='mt-3 font-display text-2xl font-semibold'>
        {selectedCategoryName ?? copy.catalog.title}
      </h1>

      <div className='mt-8'>
        <div className='flex flex-wrap items-center justify-between gap-4'>
          <button
            type='button'
            aria-expanded={filtersOpen}
            aria-controls='product-filters'
            onClick={() => setFiltersOpen((open) => !open)}
            className='inline-flex min-h-11 items-center gap-3 rounded-full border border-jute bg-transparent px-5 text-sm font-semibold text-ink transition-colors hover:bg-jute/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jute'
          >
            <svg
              aria-hidden='true'
              viewBox='0 0 20 20'
              fill='none'
              className='h-4 w-4'
            >
              <path
                d='M3 5h14M5.5 10h9M8 15h4'
                stroke='currentColor'
                strokeWidth='1.7'
                strokeLinecap='round'
              />
            </svg>
            <span>{copy.catalog.filters}</span>
            {activeFilterCount > 0 ? (
              <span className='flex h-5 min-w-5 items-center justify-center rounded-full bg-sage-dark px-1 text-[11px] font-bold text-white'>
                {activeFilterCount}
              </span>
            ) : null}
            <svg
              aria-hidden='true'
              viewBox='0 0 20 20'
              fill='none'
              className={`h-4 w-4 transition-transform ${filtersOpen ? "rotate-180" : ""}`}
            >
              <path
                d='m5 7.5 5 5 5-5'
                stroke='currentColor'
                strokeWidth='1.7'
                strokeLinecap='round'
                strokeLinejoin='round'
              />
            </svg>
          </button>
        </div>

        <motion.div
          id='product-filters'
          initial={false}
          animate={
            filtersOpen
              ? { height: "auto", opacity: 1, marginTop: 16 }
              : { height: 0, opacity: 0, marginTop: 0 }
          }
          transition={{ duration: 0.3, ease: filterPanelEase }}
          aria-hidden={!filtersOpen}
          inert={!filtersOpen}
          className='overflow-hidden'
        >
          <div className='grid gap-5 rounded-2xl border border-emerald-900/10  p-4 shadow-sm sm:grid-cols-2 sm:p-6 lg:grid-cols-4'>
            {categoriesLoading && !categories.length ? (
              <div className='space-y-3 border-b border-emerald-900/10 pb-3'>
                <SkeletonLoader className='h-3 w-1/3' />
                <SkeletonLoader className='h-5 w-2/3' />
              </div>
            ) : (
              <FilterListbox
                label={copy.catalog.category}
                value={category}
                surfaceClassName='bg-none'
                borderClassName='border-emerald-900/10'
                accentClassName='bg-sage-dark'
                onChange={(next) =>
                  update({
                    category: next || null,
                    subcategory: null,
                  })
                }
                options={[
                  { value: "", label: copy.catalog.allCategories },
                  ...categories.map((item) => ({
                    value: item.slug || item._id,
                    label: categoryDisplayName(item, language),
                  })),
                ]}
              />
            )}

            {selectedCategoryId && subcategoriesLoading && !subcategories.length ? (
              <div className='space-y-3 border-b border-emerald-900/10 pb-3'>
                <SkeletonLoader className='h-3 w-1/3' />
                <SkeletonLoader className='h-5 w-2/3' />
              </div>
            ) : (
              <FilterListbox
                label={copy.catalog.subcategory}
                value={subcategory}
                disabled={!category}
                surfaceClassName='bg-none'
                borderClassName='border-emerald-900/10'
                accentClassName='bg-sage-dark'
                onChange={(next) => update({ subcategory: next || null })}
                options={[
                  { value: "", label: copy.catalog.allSubcategories },
                  ...subcategories.map((item) => ({
                    value: item.slug || item._id,
                    label: `${item.depth > 1 ? "— ".repeat(item.depth - 1) : ""}${categoryDisplayName(item, language)}`,
                  })),
                ]}
              />
            )}

            {canSeePrices ? (
            <div className='border-b border-emerald-900/10 pb-3'>
              <label
                htmlFor='minimum-product-price'
                className='text-xs uppercase tracking-[0.16em] text-ink-muted'
              >
                {copy.catalog.price}
              </label>
              <div className='mt-3 flex items-center gap-3'>
                <input
                  id='minimum-product-price'
                  type='number'
                  min={0}
                  placeholder='€'
                  aria-label='Minimum price'
                  value={minPrice ?? ""}
                  onChange={(event) =>
                    update({ minPrice: event.target.value || null })
                  }
                  className='w-full rounded-lg border border-emerald-900/15 bg-white/80 px-3 py-2 text-sm outline-none transition focus:border-sage-dark'
                />
                <span className='text-ink-muted'>–</span>
                <input
                  type='number'
                  min={0}
                  placeholder='€'
                  aria-label='Maximum price'
                  value={maxPrice ?? ""}
                  onChange={(event) =>
                    update({ maxPrice: event.target.value || null })
                  }
                  className='w-full rounded-lg border border-emerald-900/15 bg-white/80 px-3 py-2 text-sm outline-none transition focus:border-sage-dark'
                />
              </div>
            </div>
            ) : null}

            <div className='flex flex-col justify-center gap-4 sm:col-span-2 lg:col-span-1'>
              <label className='flex items-center justify-between gap-3 text-sm'>
                <span>{copy.catalog.discount}</span>
                <input
                  type='checkbox'
                  checked={discountActive}
                  onChange={(event) =>
                    update({
                      discountActive: event.target.checked ? "true" : null,
                    })
                  }
                  className='h-4 w-4 accent-sage-dark'
                />
              </label>

              <label className='flex items-center justify-between gap-3 text-sm'>
                <span>{copy.catalog.customizable}</span>
                <input
                  type='checkbox'
                  checked={customizableOnly}
                  onChange={(event) =>
                    update({
                      customizable: event.target.checked ? "true" : null,
                    })
                  }
                  className='h-4 w-4 accent-sage-dark'
                />
              </label>
            </div>
          </div>
        </motion.div>

        <div className='mt-8'>
          {isPending ? (
            <ProductGridSkeleton />
          ) : products.length === 0 ? (
            <p className='text-ink-muted'>{copy.catalog.empty}</p>
          ) : (
            <div className='grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-5 md:gap-y-10 xl:grid-cols-6 xl:gap-x-4'>
              {products.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}

          {totalPages > 1 ? (
            <div className='mt-12 flex gap-2'>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                (item) => (
                  <button
                    key={item}
                    type='button'
                    onClick={() => update({ page: String(item) })}
                    className={`h-9 w-9 text-xs ${item === page ? "bg-ink text-canvas" : "border border-line"}`}
                  >
                    {item}
                  </button>
                ),
              )}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
