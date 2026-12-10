'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';
import { useAppDispatch, useAppSelector } from '@/store';
import { setQuoteItems } from '@/store';
import { useGetCategoryTreeQuery, useGetProductsQuery, useGetSubCategoriesQuery } from '@/services/api';
import { t } from '@/i18n/dictionary';
import { getProductTitle } from '@/utils/productDisplay';
import { productImageSrc, productItemCode } from '@/utils/product';
import { categoryDisplayName } from '@/utils/categoryDisplay';
import { FilterListbox } from '@/components/ui/FilterListbox';
import { quoteDraftFromProduct } from '@/utils/quoteDraft';
import type { Language, Product, QuoteDraftItem } from '@/types';

function toDraft(product: Product, language: Language): QuoteDraftItem | null {
  const productId = String(product._id || '').trim();
  if (!productId) return null;
  return quoteDraftFromProduct(product, language);
}

export function WholesaleCatalog() {
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Record<string, QuoteDraftItem>>({});
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [customizableOnly, setCustomizableOnly] = useState(false);
  const [advanced, setAdvanced] = useState(false);

  useEffect(() => {
    const nextSearch = searchInput.trim();
    const timer = window.setTimeout(() => {
      setSearch((prev) => {
        if (prev !== nextSearch) setPage(1);
        return nextSearch;
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data: treeData } = useGetCategoryTreeQuery();
  const categories = treeData?.data ?? [];
  const selectedCategoryId =
    categories.find((item) => item.slug === category || item._id === category)?._id ?? '';
  const { data: subData } = useGetSubCategoriesQuery(
    { id: selectedCategoryId },
    { skip: !selectedCategoryId },
  );
  const subcategories = selectedCategoryId
    ? (subData?.data ?? categories.find((item) => item._id === selectedCategoryId)?.children ?? [])
    : [];

  const { data, isFetching } = useGetProductsQuery({
    page,
    limit: 40,
    lang: language,
    search: search || undefined,
    category: category || undefined,
    subcategory: subcategory || undefined,
    isCustomizable: customizableOnly || undefined,
  });
  const products = data?.data.data ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.data.total ?? 0) / 40));

  const allIds = useMemo(() => products.map((item) => item._id), [products]);
  const allChecked = allIds.length > 0 && allIds.every((id) => Boolean(selected[id]));

  const toggle = (product: Product) => {
    setSelected((current) => {
      if (current[product._id]) {
        const next = { ...current };
        delete next[product._id];
        return next;
      }
      const draft = toDraft(product, language);
      if (!draft) return current;
      return { ...current, [product._id]: draft };
    });
  };

  const togglePage = () => {
    if (allChecked) {
      setSelected((current) => {
        const next = { ...current };
        allIds.forEach((id) => {
          delete next[id];
        });
        return next;
      });
      return;
    }
    setSelected((current) => {
      const next = { ...current };
      products.forEach((product) => {
        const draft = toDraft(product, language);
        if (draft) next[product._id] = draft;
      });
      return next;
    });
  };

  const saveProducts = () => {
    const drafts = Object.values(selected).filter((item) => item.productId);
    if (!drafts.length) {
      toast.error(copy.quote.empty);
      return;
    }
    dispatch(setQuoteItems(drafts));
    toast.success(copy.quote.added);
    router.replace('/wholesale');
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">B2B</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">{copy.quote.catalogTitle}</h1>
        </div>
        <button
          type="button"
          onClick={() => router.push('/wholesale')}
          className="rounded-full border border-line px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em]"
        >
          {copy.quote.back}
        </button>
      </div>

      <div className="mt-8">
        <label className="block text-sm">
          <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.quote.search}</span>
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder={`${copy.quote.search} / ${copy.quote.itemCode}`}
            className="mt-2 w-full border-b border-line bg-transparent py-2 outline-none"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={() => setAdvanced((current) => !current)}
        className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted"
      >
        {copy.quote.advanced} {advanced ? '▴' : '▾'}
      </button>

      {advanced ? (
        <div className="mt-4 grid gap-6 border border-line p-4 sm:grid-cols-2 lg:grid-cols-3">
          <FilterListbox
            label={copy.catalog.category}
            value={category}
            onChange={(next) => {
              setCategory(next);
              setSubcategory('');
              setPage(1);
            }}
            options={[
              { value: '', label: copy.catalog.allCategories },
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
            onChange={(next) => {
              setSubcategory(next);
              setPage(1);
            }}
            options={[
              { value: '', label: copy.catalog.allSubcategories },
              ...subcategories.map((item) => ({
                value: item.slug || item._id,
                label: categoryDisplayName(item, language),
              })),
            ]}
          />
          <label className="flex items-center justify-between gap-3 self-end text-sm">
            <span>{copy.catalog.customizable}</span>
            <input
              type="checkbox"
              checked={customizableOnly}
              onChange={(event) => {
                setCustomizableOnly(event.target.checked);
                setPage(1);
              }}
            />
          </label>
        </div>
      ) : null}

      <div className="mt-8 overflow-x-auto border border-line">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-sand text-xs uppercase tracking-[0.12em] text-ink-muted">
            <tr>
              <th className="px-3 py-3">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={togglePage}
                  aria-label="Select all"
                />
              </th>
              <th className="px-3 py-3"> </th>
              <th className="px-3 py-3">{copy.quote.products}</th>
              <th className="px-3 py-3">{copy.quote.itemCode}</th>
              <th className="px-3 py-3">{copy.quote.unit}</th>
              <th className="px-3 py-3">{copy.quote.cbm}</th>
              <th className="px-3 py-3">{copy.quote.container20}</th>
              <th className="px-3 py-3">{copy.quote.container40}</th>
            </tr>
          </thead>
          <tbody>
            {isFetching ? (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-ink-muted">
                  …
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-ink-muted">
                  {copy.catalog.empty}
                </td>
              </tr>
            ) : (
              products.map((product) => {
                const title = getProductTitle(product, language);
                const src = productImageSrc(product.images?.[0]);
                return (
                  <tr
                    key={product._id}
                    className="border-t border-line cursor-pointer"
                    onClick={() => toggle(product)}
                  >
                    <td className="px-3 py-3" onClick={(event) => event.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={Boolean(selected[product._id])}
                        onChange={() => toggle(product)}
                      />
                    </td>
                    <td className="px-3 py-3">
                      {src ? (
                        <img src={src} alt="" className="h-14 w-14 object-cover" />
                      ) : (
                        <div className="h-14 w-14 bg-sand" />
                      )}
                    </td>
                    <td className="px-3 py-3 font-medium">{title}</td>
                    <td className="px-3 py-3 text-ink-muted">{productItemCode(product) || '—'}</td>
                    <td className="px-3 py-3">{product.unitType ?? 'piece'}</td>
                    <td className="px-3 py-3">{(product.cbmPerUnit ?? 0).toFixed(4)}</td>
                    <td className="px-3 py-3">{product.containerCapacity?.twentyFoot ?? '—'}</td>
                    <td className="px-3 py-3">{product.containerCapacity?.fortyFoot ?? '—'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {totalPages > 1 ? (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {Array.from({ length: totalPages }, (_, index) => index + 1).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPage(item)}
              className={`h-9 w-9 text-xs ${page === item ? 'bg-ink text-canvas' : 'border border-line'}`}
            >
              {item}
            </button>
          ))}
        </div>
      ) : null}
      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={saveProducts}
          className="rounded-full bg-ink px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-canvas"
        >
          {copy.quote.saveProducts} ({Object.keys(selected).length})
        </button>
      </div>
    </section>
  );
}
