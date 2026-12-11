'use client';

import { useMemo, useState } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import Link from 'next/link';
import { CatalogImage } from '@/components/product/CatalogImage';
import { CatalogueSelect } from '@/components/catalogue/CatalogueSelect';
import type { CatalogueProduct, CatalogueResult } from '@/lib/familyCatalogue';

type Variant = CatalogueProduct['variants'][number];
type StaffPrice = { sku: string; price: number; currency: 'EUR'; priceCode: string };
type Card = { product: CatalogueProduct; variant?: Variant };
const dimensionText = (variant?: Variant) => {
  if (!variant) return '';
  const values = [variant.widthCm, variant.heightCm, variant.depthCm].filter((n): n is number => n != null);
  return values.length ? values.join(' × ') + ' cm' : '';
};
export function BookGrid({ result, staffPrices, es }: { result: CatalogueResult; staffPrices: Record<string, StaffPrice>; es: boolean }) {
  const [category, setCategory] = useState('');
  const [color, setColor] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Card | null>(null);
  const [selectedSku, setSelectedSku] = useState('');
  const [imageIndex, setImageIndex] = useState(0);
  const cards = useMemo<Card[]>(() => result.data.flatMap<Card>(product => product.variants.length
    ? product.variants.map(variant => ({ product, variant })) : [{ product, variant: undefined }]), [result.data]);
  const colors = [...new Set(cards.map(card => card.variant?.color).filter((value): value is string => Boolean(value)))].sort();
  const filtered = cards.filter(({ product, variant }) =>
    (!category || product.family === category || product.category === category) &&
    (!color || variant?.color === color) &&
    (!search || [product.name, product.itemCode, variant?.sku].some(value => value?.toLowerCase().includes(search.toLowerCase().trim()))));
  const product = selected?.product;
  const variant = product?.variants.find(item => item.sku === selectedSku) ?? selected?.variant;
  const images = [...new Set([...(variant?.images ?? []), variant?.image, ...(product?.images ?? []), product?.image].filter((value): value is string => Boolean(value)))];
  const price = variant && staffPrices[variant.sku];
  const open = (card: Card) => { setSelected(card); setSelectedSku(card.variant?.sku ?? ''); setImageIndex(0); };
  const image = (src: string, alt: string, className: string) => <CatalogImage src={src} alt={alt} width={700} height={875} className={className} />;
  return <>
    <div className="mb-6 grid gap-3 rounded-xl border border-[#d8d0c3] bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1fr_190px_190px]">
      <label className="text-sm">{es ? 'Buscar título, código o SKU' : 'Search title, item code or SKU'}<input value={search} onChange={event => setSearch(event.target.value)} className="mt-1 w-full rounded border border-[#d8d0c3] px-3 py-2" /></label>
      <CatalogueSelect name="grid-category" label={es ? 'Categoría' : 'Category'} initialValue={category} options={[{value:'',label:es?'Todas':'All categories'},...result.categories.filter(item => item.family === item.slug).map(item => ({value:item.slug,label:item.name}))]} onChange={setCategory} />
      <CatalogueSelect name="grid-color" label={es ? 'Color' : 'Color'} initialValue={color} options={[{value:'',label:es?'Todos':'All colors'},...colors.map(value => ({value,label:value}))]} onChange={setColor} />
    </div>
    <p className="mb-4 text-sm text-[#53645d]" aria-live="polite">{filtered.length} {es ? 'variantes' : 'variants'}</p>
    {filtered.length ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {filtered.map(({ product, variant }, index) => {
        const cardPrice = variant && staffPrices[variant.sku];
        const photo = variant?.image || product.image;
        return <article key={`${product.id}:${variant?.sku ?? index}`} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#d8d0c3] bg-white shadow-sm">
          <div className="aspect-[4/5] overflow-hidden bg-[#f1eee7]">{photo ? image(photo, product.name, 'h-full w-full object-cover') : <div className="flex h-full items-center justify-center text-sm text-[#708077]">{es ? 'Sin imagen' : 'No image'}</div>}</div>
          <div className="flex flex-1 flex-col p-4">
            <p className="text-xs uppercase tracking-wider text-[#718077]">{product.family || product.category}</p>
            <h2 className="mt-2 font-display text-lg leading-snug">{product.name}</h2>
            <p className="mt-2 text-sm text-[#53645d]">{[variant?.title, variant?.color, variant?.size].filter(Boolean).join(' · ') || (es ? 'Consultar variante' : 'Variant on inquiry')}</p>
            <p className="mt-2 break-words font-mono text-xs text-[#223b33]">{variant?.sku || product.itemCode || '—'}</p>
            <p className="mt-3 text-sm font-semibold">{cardPrice ? new Intl.NumberFormat(es?'es-ES':'en-US',{style:'currency',currency:cardPrice.currency}).format(cardPrice.price) : (es?'Consultar precio':'Price on inquiry')}</p>
            <button type="button" onClick={() => open({product,variant})} className="mt-auto pt-4 text-left text-sm font-semibold underline underline-offset-4">{es ? 'Ver detalles' : 'View details'} →</button>
          </div>
        </article>;
      })}
    </div> : <div className="rounded-xl bg-white p-10 text-center">{es ? 'No se encontraron productos.' : 'No products match these filters.'}</div>}
    <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-[#14251e]/60" />
      <div className="fixed inset-0 flex justify-end"><DialogPanel className="h-full w-full max-w-2xl overflow-y-auto bg-[#faf8f3] p-5 shadow-xl sm:p-8">
        <div className="flex justify-between gap-4"><DialogTitle className="font-display text-2xl">{product?.name}</DialogTitle><button type="button" onClick={() => setSelected(null)} aria-label={es?'Cerrar':'Close'} className="self-start rounded border px-3 py-1">✕</button></div>
        <p className="mt-2 text-sm text-[#53645d]">{product?.description}</p>
        <div className="mt-5 aspect-[4/5] max-h-[430px] overflow-hidden rounded-lg bg-[#eee9de]">{images[imageIndex] ? image(images[imageIndex],product?.name ?? '', 'h-full w-full object-contain') : <div className="flex h-full items-center justify-center text-sm">{es?'Sin imagen':'No image'}</div>}</div>
        {images.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto">{images.map((src,index) => <button type="button" key={src} onClick={() => setImageIndex(index)} aria-label={`${es?'Imagen':'Image'} ${index+1}`} aria-current={imageIndex===index?'true':undefined} className="h-16 w-16 shrink-0 overflow-hidden rounded border">{image(src,product?.name ?? '', 'h-full w-full object-cover')}</button>)}</div>}
        {product && product.variants.length > 1 && <label className="mt-5 block text-sm">{es?'Variante':'Variant'}<select value={variant?.sku ?? ''} onChange={event => {setSelectedSku(event.target.value);setImageIndex(0);}} className="mt-1 w-full rounded border border-[#d8d0c3] bg-white p-2">{product.variants.map(item => <option key={item.sku} value={item.sku}>{[item.title,item.color,item.size,item.sku].filter(Boolean).join(' · ')}</option>)}</select></label>}
        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">{([
          [es?'Código de artículo':'Item code',product?.itemCode],['SKU',variant?.sku],
          [es?'Material':'Material',product?.materials],[es?'Dimensiones':'Dimensions',dimensionText(variant)],
          [es?'Tamaño':'Size',variant?.size],[es?'Color':'Color',variant?.color],
          [es?'Disponibilidad':'Stock status',variant?.stockStatus === 'in_stock' ? (es?'Disponible':'In stock') : (es?'Consultar':'Inquire')],
          [es?'Precio':'Price',price ? new Intl.NumberFormat(es?'es-ES':'en-US',{style:'currency',currency:price.currency}).format(price.price) : (es?'Consultar precio':'Price on inquiry')],
        ] as const).filter(([,value]) => Boolean(value)).map(([label,value]) => <div key={label} className="min-w-0 border-b border-[#d8d0c3] pb-2"><dt className="font-semibold">{label}</dt><dd className="break-words text-[#53645d]">{value}</dd></div>)}</dl>
        {variant?.sku && <div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={async () => { await navigator.clipboard.writeText(variant.sku); }} className="rounded bg-[#223b33] px-4 py-2 text-sm text-white">{es?'Copiar SKU':'Copy SKU'}</button><Link href={'/catalogue/variants/'+encodeURIComponent(variant.sku)} className="rounded border border-[#223b33] px-4 py-2 text-sm">{es?'Ficha completa':'Full specification'} →</Link></div>}
      </DialogPanel></div>
    </Dialog>
  </>;
}
