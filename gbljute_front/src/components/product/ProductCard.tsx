"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { useAppDispatch } from "@/store";
import { addQuoteItem } from "@/store";
import { useProductActions } from "@/hooks/useProductActions";
import { useShopCurrency } from "@/hooks/useShopCurrency";
import { effectivePrice, vatLabel } from "@/utils/money";
import {
  productHref,
  productImageAlt,
  productImageSrc,
  productItemCode,
} from "@/utils/product";
import { getProductTitle } from "@/utils/productDisplay";
import { quoteDraftFromProduct } from "@/utils/quoteDraft";
import { t, dictTexts } from "@/i18n/dictionary";
import { LocaleText } from "@/components/i18n/LocaleText";
import { safeImageSrc, useImageFallback } from '@/utils/image';
import { useGetAppSettingsQuery } from "@/services/api";
import {
  productIsCustomizable,
  showDirectPurchase,
  showQuotation,
} from "@/utils/commerce";
import type { Product } from "@/types";

const ease = [0.22, 1, 0.36, 1] as const;

export function ProductCard({ product }: { product: Product }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { language, format } = useShopCurrency();
  const copy = t(language);
  const { addToBag, buyNow, adding } = useProductActions();
  const { data: settingsData } = useGetAppSettingsQuery();
  const settings = settingsData?.data;
  const canBuy = showDirectPurchase(settings, product);
  const canQuote = showQuotation(settings, product);
  const title = getProductTitle(product, language);
  const image = Array.isArray(product.images) ? product.images[0] : undefined;
  const src = productImageSrc(image);
  const alt = productImageAlt(image, language, title);
  const price = effectivePrice(product);
  const onSale = price < product.basePrice;
  const isNew = Boolean(product.isNewArrival);

  const onAdd = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    void addToBag(product);
  };

  const onBuy = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    void buyNow(product);
  };

  const onQuote = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    dispatch(
      addQuoteItem(
        quoteDraftFromProduct(product, language, {
          name: title,
          image: src,
        }),
      ),
    );
    toast.success(copy.quote.added);
    router.push("/wholesale");
  };

  return (
    <motion.article
      initial='rest'
      whileHover='hover'
      className='group relative flex h-full flex-col rounded-xl border-1 border-line bg-canvas p-3 transition hover:shadow-lg'
    >
      <div className='relative aspect-[4/5] overflow-hidden bg-sand shadow-sm shadow-[#c4a574] rounded-xl'>
        <Link
          href={productHref(product, language)}
          className='absolute inset-0'
        >
          {src ? (
            <img
              src={safeImageSrc(src)}
              onError={useImageFallback}
              alt={alt}
              className='h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]'
            />
          ) : (
            <div className='flex h-full items-center justify-center text-sm text-ink-muted'>
              {title}
            </div>
          )}
        </Link>
        <div className='pointer-events-none absolute left-3 top-3 z-10 flex flex-col gap-1'>
          {isNew ? (
            <span className='bg-canvas px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink'>
              {copy.catalog.new}
            </span>
          ) : null}
          {onSale ? (
            <span className='bg-jute px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink'>
              {copy.catalog.sale}
            </span>
          ) : null}
          {productIsCustomizable(product) ? (
            <span className='bg-canvas px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink'>
              {copy.product.customizable}
            </span>
          ) : null}
        </div>
        <motion.div
          variants={{
            rest: { opacity: 0, y: 14, pointerEvents: "none" },
            hover: { opacity: 1, y: 0, pointerEvents: "auto" },
          }}
          transition={{ duration: 0.28, ease }}
          className='absolute inset-x-3 bottom-3 z-10 hidden flex-col gap-2 md:flex'
        >
          {canBuy ? (
            <>
              <button
                type='button'
                disabled={adding}
                onClick={onAdd}
                className='flex w-full items-center justify-center gap-2 rounded-full bg-canvas/95 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink shadow-[0_8px_24px_rgba(26,26,26,0.12)] backdrop-blur-sm hover:bg-canvas cursor-pointer disabled:opacity-50'
              >
                <BagIcon />
                <LocaleText
                  language={language}
                  texts={dictTexts((d) => d.product.addToCart)}
                />
              </button>
              <button
                type='button'
                disabled={adding}
                onClick={onBuy}
                className='flex w-full items-center justify-center gap-2 rounded-full bg-ink px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-canvas hover:bg-ink/90 disabled:opacity-50 cursor-pointer'
              >
                <BoltIcon />
                <LocaleText
                  language={language}
                  texts={dictTexts((d) => d.product.buyNow)}
                />
              </button>
            </>
          ) : null}
          {canQuote ? (
            <button
              type='button'
              onClick={onQuote}
              className='flex w-full items-center justify-center rounded-full bg-sage-dark px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white'
            >
              {copy.quote.add}
            </button>
          ) : null}
        </motion.div>
      </div>
      <div className='mt-4 flex min-w-0 flex-1 flex-col space-y-1'>
        <Link href={productHref(product, language)} className='block'>
          <h3
            title={title}
            className='line-clamp-2 h-[2.6rem] overflow-hidden font-display text-[15px] font-medium leading-snug text-ink'
          >
            {title}
          </h3>
        </Link>
        {productItemCode(product) ? (
          <p className='text-[11px] uppercase tracking-[0.12em] text-ink-muted'>
            {productItemCode(product)}
          </p>
        ) : (
          <p className='h-[1.05rem]' aria-hidden />
        )}
        <p className='text-sm text-ink-muted'>
          {onSale ? (
            <>
              <span className='mr-2 line-through opacity-60'>
                {format(product.basePrice)}
              </span>
              <span className='text-ink'>
                {format(price)} {vatLabel(language, false)}
              </span>
            </>
          ) : (
            <>
              {format(price)} {vatLabel(language, false)}
            </>
          )}
        </p>
        <div className='flex gap-2 pt-2 md:hidden'>
          {canBuy ? (
            <>
              <button
                type='button'
                disabled={adding}
                onClick={onAdd}
                className='flex min-w-0 flex-1 items-center justify-center gap-1.5 border border-line py-2 text-[10px] font-semibold uppercase tracking-[0.12em]'
              >
                <BagIcon />
                <LocaleText
                  language={language}
                  texts={dictTexts((d) => d.product.addToCart)}
                />
              </button>
              <button
                type='button'
                disabled={adding}
                onClick={onBuy}
                className='flex min-w-0 flex-1 items-center justify-center gap-1.5 bg-ink py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-canvas'
              >
                <BoltIcon />
                <LocaleText
                  language={language}
                  texts={dictTexts((d) => d.product.buyNow)}
                />
              </button>
            </>
          ) : null}
          {canQuote ? (
            <button
              type='button'
              onClick={onQuote}
              className='flex min-w-0 flex-1 items-center justify-center bg-sage-dark py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-white'
            >
              {copy.quote.add}
            </button>
          ) : null}
        </div>
      </div>
    </motion.article>
  );
}

function BagIcon() {
  return (
    <svg
      width='13'
      height='13'
      viewBox='0 0 24 24'
      fill='none'
      aria-hidden
      className='shrink-0'
    >
      <path
        d='M6 8h12l-1 13H7L6 8Z'
        stroke='currentColor'
        strokeWidth='1.6'
        strokeLinejoin='round'
      />
      <path
        d='M9 8V7a3 3 0 0 1 6 0v1'
        stroke='currentColor'
        strokeWidth='1.6'
        strokeLinecap='round'
      />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg
      width='13'
      height='13'
      viewBox='0 0 24 24'
      fill='none'
      aria-hidden
      className='shrink-0'
    >
      <path
        d='M13 2 4 14h7l-1 8 10-14h-7l0-6Z'
        stroke='currentColor'
        strokeWidth='1.6'
        strokeLinejoin='round'
      />
    </svg>
  );
}
