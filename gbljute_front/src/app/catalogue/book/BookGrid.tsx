'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CatalogImage } from '@/components/product/CatalogImage';
import { CatalogueSelect } from '@/components/catalogue/CatalogueSelect';
import { catalogueText, type CatalogueCopyKey } from '@/i18n/catalogue';
import { LOCALE_INTL } from '@/i18n/locales';
import type { Language } from '@/types';
import type { CatalogueProduct, CatalogueResult } from '@/lib/familyCatalogue';

type Variant = CatalogueProduct['variants'][number];
type StaffPrice = { sku: string; price: number; currency: 'EUR'; priceCode: string };
type Card = { product: CatalogueProduct; variant?: Variant };
export function BookGrid({ result, staffPrices, language }: { result: CatalogueResult; staffPrices: Record<string, StaffPrice>; language: Language }) {
  const text = (key: CatalogueCopyKey) => catalogueText(language, key);
  const [category, setCategory] = useState('');
  const [color, setColor] = useState('');
  const [search, setSearch] = useState('');
  const cards = useMemo<Card[]>(() => result.data.flatMap<Card>(product => product.variants.length
    ? product.variants.map(variant => ({ product, variant })) : [{ product, variant: undefined }]), [result.data]);
  const colors = [...new Set(cards.map(card => card.variant?.color).filter((value): value is string => Boolean(value)))].sort();
  const filtered = cards.filter(({ product, variant }) =>
    (!category || product.family === category || product.category === category) &&
    (!color || variant?.color === color) &&
    (!search || [product.name, product.itemCode, variant?.sku].some(value => value?.toLowerCase().includes(search.toLowerCase().trim()))));
  const image = (src: string, alt: string, className: string) => <CatalogImage src={src} alt={alt} width={700} height={875} className={className} />;
  return <>
    <div className="mb-6 grid gap-3 rounded-xl border border-[#d8d0c3] bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1fr_190px_190px]">
      <label className="text-sm">{text('searchTitleSku')}<input value={search} onChange={event => setSearch(event.target.value)} className="mt-1 w-full rounded border border-[#d8d0c3] px-3 py-2" /></label>
      <CatalogueSelect name="grid-category" label={text('category')} initialValue={category} options={[{value:'',label:text('allCategories')},...result.categories.filter(item => item.family === item.slug).map(item => ({value:item.slug,label:item.name}))]} onChange={setCategory} />
      <CatalogueSelect name="grid-color" label={text('color')} initialValue={color} options={[{value:'',label:text('allColors')},...colors.map(value => ({value,label:value}))]} onChange={setColor} />
    </div>
    <p className="mb-4 text-sm text-[#53645d]" aria-live="polite">{filtered.length} {text('variants')}</p>
    {filtered.length ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {filtered.map(({ product, variant }, index) => {
        const cardPrice = variant && staffPrices[variant.sku];
        const photo = variant?.image || product.image;
        const productHref = variant?.sku
          ? '/catalogue/variants/' + encodeURIComponent(variant.sku)
          : '/products/' + encodeURIComponent(product.id);
        return <article key={`${product.id}:${variant?.sku ?? index}`} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#d8d0c3] bg-white shadow-sm">
          <div className="aspect-[4/5] overflow-hidden bg-[#f1eee7]">{photo ? <Link href={productHref} aria-label={`${text('viewDetails')}: ${product.name}`} className="block h-full w-full">{image(photo, product.name, 'h-full w-full object-contain')}</Link> : <div className="flex h-full items-center justify-center text-sm text-[#708077]">{text('noImage')}</div>}</div>
          <div className="flex flex-1 flex-col p-4">
            <p className="text-xs uppercase tracking-wider text-[#718077]">{product.family || product.category}</p>
            <h2 title={product.name} className="mt-2 truncate whitespace-nowrap font-display text-lg leading-snug">{product.name}</h2>
            <p className="mt-2 text-sm text-[#53645d]">{[variant?.title, variant?.color, variant?.size].filter(Boolean).join(' · ') || text('variantInquiry')}</p>
            <p className="mt-2 break-words font-mono text-xs text-[#223b33]">{variant?.sku || product.itemCode || '—'}</p>
            <p className="mt-3 text-sm font-semibold">{cardPrice ? new Intl.NumberFormat(LOCALE_INTL[language],{style:'currency',currency:cardPrice.currency}).format(cardPrice.price) : text('priceInquiry')}</p>
          </div>
        </article>;
      })}
    </div> : <div className="rounded-xl bg-white p-10 text-center">{text('noProductsMatch')}</div>}
  </>;
}
