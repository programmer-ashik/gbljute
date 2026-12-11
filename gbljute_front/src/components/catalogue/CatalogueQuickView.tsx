'use client';

import { useState } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import Link from 'next/link';
import { CatalogImage } from '@/components/product/CatalogImage';
import type { CatalogueProduct } from '@/lib/familyCatalogue';

export function CatalogueQuickView({ product, es }: { product: CatalogueProduct; es: boolean }) {
  const [open, setOpen] = useState(false);
  const variant = product.variants[0];
  return <>
    <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center justify-center rounded-full border border-[#9aa89e] bg-white px-4 py-2.5 text-sm font-medium text-[#223b33] transition hover:border-[#223b33] hover:bg-[#f1f4ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#223b33]">
      <span aria-hidden="true" className="mr-2 text-base">◉</span>{es ? 'Vista rápida' : 'Quick view'}
    </button>
    <Dialog open={open} onClose={setOpen} className="relative z-[90]">
      <DialogBackdrop className="fixed inset-0 bg-[#14251e]/65" />
      <div className="fixed inset-0 flex items-center justify-center overflow-y-auto p-4 sm:p-8">
        <DialogPanel className="relative grid w-full max-w-3xl overflow-hidden rounded-2xl bg-[#faf8f3] shadow-2xl md:grid-cols-2">
          <button type="button" onClick={() => setOpen(false)} aria-label={es ? 'Cerrar vista rápida' : 'Close quick view'} className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-xl shadow-sm focus-visible:outline-2 focus-visible:outline-[#223b33]">×</button>
          <div className="aspect-square bg-[#eee9de]">
            {product.image ? <CatalogImage src={product.image} alt={product.name} width={720} height={720} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-sm text-[#607168]">{es ? 'Imagen no disponible' : 'Image unavailable'}</div>}
          </div>
          <div className="flex flex-col justify-center p-7 sm:p-9">
            <p className="text-xs uppercase tracking-widest text-[#708077]">{product.family || product.category}</p>
            <DialogTitle className="mt-2 font-display text-3xl text-[#223b33]">{product.name}</DialogTitle>
            {variant && <p className="mt-2 text-xs text-[#607168]">SKU {variant.sku}</p>}
            <p className="mt-5 text-sm leading-6 text-[#52675b]">{product.description || product.specifications || product.materials || (es ? 'Detalles no disponibles' : 'Details unavailable')}</p>
            <dl className="mt-5 space-y-2 text-sm text-[#223b33]">
              {product.materials && <div className="flex justify-between gap-3"><dt>{es ? 'Materiales' : 'Material'}</dt><dd className="text-right">{product.materials}</dd></div>}
              {product.moq != null && <div className="flex justify-between gap-3"><dt>MOQ</dt><dd>{product.moq}</dd></div>}
              {variant?.color && <div className="flex justify-between gap-3"><dt>{es ? 'Color' : 'Color'}</dt><dd>{variant.color}</dd></div>}
            </dl>
            {variant && <Link href={'/catalogue/variants/' + encodeURIComponent(variant.sku)} className="mt-7 inline-flex w-fit rounded-full bg-[#223b33] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#345347] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#223b33]">{es ? 'Ver detalles' : 'View details'} <span aria-hidden="true" className="ml-2">↗</span></Link>}
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  </>;
}
