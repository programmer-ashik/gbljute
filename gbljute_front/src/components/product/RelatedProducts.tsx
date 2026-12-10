'use client';

import { useRef } from 'react';
import { ProductCard } from '@/components/product/ProductCard';
import { useAppSelector } from '@/store';
import { t } from '@/i18n/dictionary';
import type { Product } from '@/types';

export function RelatedProducts({ products }: { products: Product[] }) {
  const { language } = useAppSelector((state) => state.locale);
  const copy = t(language);
  const scroller = useRef<HTMLDivElement>(null);
  if (!products.length) return null;

  const scrollBy = (dir: number) => {
    scroller.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  return (
    <section className="mt-16 border-t border-line pt-10">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-bold">{copy.product.relatedProducts}</h2>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label={copy.product.prevImage}
            onClick={() => scrollBy(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label={copy.product.nextImage}
            onClick={() => scrollBy(1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line"
          >
            ›
          </button>
        </div>
      </div>
      <div ref={scroller} className="no-scrollbar mt-6 flex gap-5 overflow-x-auto pb-2">
        {products.map((product) => (
          <div key={product._id} className="h-full w-[16rem] shrink-0 sm:w-[18rem]">
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  );
}
