"use client";

import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAppSelector } from "@/store";
import { useGetCategoryTreeQuery, useGetSubCategoriesQuery } from "@/services/api";
import { ProductCard } from "@/components/product/ProductCard";
import { FilterListbox } from "@/components/ui/FilterListbox";
import { t } from "@/i18n/dictionary";
import { categoryDisplayName } from "@/utils/categoryDisplay";
import { flattenCategoryDescendants } from "@/utils/categoryTree";
import type { Category, PaginatedResponse, Product } from "@/types";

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

  const category = params.get("category") ?? "";
  const subcategory = params.get("subcategory") ?? "";
  const minPrice = params.get("minPrice");
  const maxPrice = params.get("maxPrice");
  const discountActive = params.get("discountActive") === "true";
  const customizableOnly = params.get("customizable") === "true";
  const page = Number(params.get("page") ?? "1");

  const { data: treeData } = useGetCategoryTreeQuery();
  const categories = treeData?.data ?? initialCategories;
  const selectedCategory =
    categories.find((item) => item.slug === category || item._id === category) ??
    null;
  const selectedCategoryId = selectedCategory?._id ?? "";
  const { data: subData } = useGetSubCategoriesQuery(
    { id: selectedCategoryId },
    { skip: !selectedCategoryId },
  );
  const subcategories = selectedCategoryId
    ? flattenCategoryDescendants(
        selectedCategory?.children ??
          subData?.data ??
          initialSubcategories,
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
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const selectedCategoryName = useMemo(() => {
    const match = categories.find(
      (item) => item.slug === category || item._id === category,
    );
    return match ? categoryDisplayName(match, language) : undefined;
  }, [categories, category, language]);

  return (
    <section className="mx-auto max-w-7xl px-6 py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">
        {copy.nav.shop}
      </p>
      <h1 className="mt-3 font-display text-2xl font-semibold">
        {selectedCategoryName ?? copy.catalog.title}
      </h1>

      <div className="mt-10 grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-8 border-r-0 border-line pr-0 lg:border-r lg:pr-8">
          <p className="text-xs uppercase tracking-[0.2em] text-ink-muted">
            {copy.catalog.filters}
          </p>

          <FilterListbox
            label={copy.catalog.category}
            value={category}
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

          <FilterListbox
            label={copy.catalog.subcategory}
            value={subcategory}
            disabled={!category}
            onChange={(next) => update({ subcategory: next || null })}
            options={[
              { value: "", label: copy.catalog.allSubcategories },
              ...subcategories.map((item) => ({
                value: item.slug || item._id,
                label: `${item.depth > 1 ? '— '.repeat(item.depth - 1) : ''}${categoryDisplayName(item, language)}`,
              })),
            ]}
          />

          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-ink-muted">
              {copy.catalog.price}
            </p>
            <div className="mt-3 flex items-center gap-3">
              <input
                type="number"
                min={0}
                placeholder="€"
                value={minPrice ?? ""}
                onChange={(event) =>
                  update({ minPrice: event.target.value || null })
                }
                className="w-full border-b border-line bg-transparent py-1 text-sm outline-none"
              />
              <span className="text-ink-muted">–</span>
              <input
                type="number"
                min={0}
                placeholder="€"
                value={maxPrice ?? ""}
                onChange={(event) =>
                  update({ maxPrice: event.target.value || null })
                }
                className="w-full border-b border-line bg-transparent py-1 text-sm outline-none"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 text-sm">
            <span>{copy.catalog.discount}</span>
            <input
              type="checkbox"
              checked={discountActive}
              onChange={(event) =>
                update({ discountActive: event.target.checked ? "true" : null })
              }
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-sm">
            <span>{copy.catalog.customizable}</span>
            <input
              type="checkbox"
              checked={customizableOnly}
              onChange={(event) =>
                update({ customizable: event.target.checked ? "true" : null })
              }
            />
          </label>
        </aside>

        <div>
          {products.length === 0 ? (
            <p className="text-ink-muted">{copy.catalog.empty}</p>
          ) : (
            <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}

          {totalPages > 1 ? (
            <div className="mt-12 flex gap-2">
              {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                (item) => (
                  <button
                    key={item}
                    type="button"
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
