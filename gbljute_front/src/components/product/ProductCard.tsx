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
import { needsVariantChoice, onlyQuoteVariant, quoteDraftFromProduct } from "@/utils/quoteDraft";
import { t } from "@/i18n/dictionary";
import { safeImageSrc, useImageFallback } from "@/utils/image";
import { useGetAppSettingsQuery } from "@/services/api";
import {
  showDirectPurchase,
  showQuotation,
} from "@/utils/commerce";
import type { Product } from "@/types";
import { usePricedProduct } from "@/hooks/usePricedProducts";
import { PriceNotice } from "@/components/product/PriceNotice";

const ease = [0.22, 1, 0.36, 1] as const;

export function ProductCard({ product: initialProduct }: { product: Product }) {
  const { product, priceState } = usePricedProduct(initialProduct);
  const priced = priceState === "shown";
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { language, format } = useShopCurrency();
  const copy = t(language);
  const { addToBag, adding } = useProductActions();
  const { data: settingsData } = useGetAppSettingsQuery();
  const settings = settingsData?.data;
  // Buying needs a price; quoting stays open to everyone.
  const canBuy = priced && showDirectPurchase(settings, product);
  const canQuote = showQuotation(settings, product);
  const title = getProductTitle(product, language);
  const image = Array.isArray(product.images) ? product.images[0] : undefined;
  const src = productImageSrc(image);
  const alt = productImageAlt(image, language, title);
  const price = effectivePrice(product);
  const onSale = price < product.basePrice;

  const onAdd = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    void addToBag(product);
  };

  const onQuote = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    // Several colours or sizes: the buyer picks one on the product page, so the quotation
    // never carries a colour they did not choose.
    if (needsVariantChoice(product)) {
      toast.info(copy.quote.chooseVariant);
      router.push(productHref(product, language));
      return;
    }
    dispatch(
      addQuoteItem(
        quoteDraftFromProduct(product, language, {
          name: title,
          image: src,
          variant: onlyQuoteVariant(product),
        }),
      ),
    );
    toast.success(copy.quote.added);
    router.push("/wholesale");
  };

  const renderActionButtons = () => (
    <>
      {canBuy ? (
        <button
          type='button'
          disabled={adding}
          aria-label={copy.nav.cart}
          title={copy.nav.cart}
          onClick={onAdd}
          className='flex h-10 w-10 items-center justify-center rounded-full bg-canvas/95 text-ink shadow-md backdrop-blur-sm transition hover:bg-white disabled:opacity-50'
        >
          <CartIcon />
        </button>
      ) : null}
      {canQuote ? (
        <button
          type='button'
          aria-label={copy.quote.add}
          title={copy.quote.add}
          onClick={onQuote}
          className='flex h-10 w-10 items-center justify-center rounded-full bg-sage-dark text-white shadow-md transition hover:bg-sage'
        >
          <ShipIcon />
        </button>
      ) : null}
    </>
  );

  return (
    <motion.article
      initial='rest'
      whileHover='hover'
      className='group relative flex h-full flex-col rounded-xl border-1 border-line bg-canvas p-3 transition hover:shadow-lg'
    >
      <div className='relative aspect-[4/5] overflow-hidden bg-sand rounded-xl'>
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
        {onSale ? (
          <div className='pointer-events-none absolute left-3 top-3 z-10'>
            <span className='bg-jute px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink'>
              {copy.catalog.sale}
            </span>
          </div>
        ) : null}
        {canBuy || canQuote ? (
          <motion.div
            variants={{
              rest: { opacity: 0, y: 14, pointerEvents: "none" },
              hover: { opacity: 1, y: 0, pointerEvents: "auto" },
            }}
            transition={{ duration: 0.28, ease }}
            className='absolute inset-x-3 bottom-3 z-10 hidden flex-row justify-center gap-2 xl:flex'
          >
            {renderActionButtons()}
          </motion.div>
        ) : null}
      </div>
      <div className='mt-4 flex min-w-0 flex-1 flex-col space-y-1'>
        <Link href={productHref(product, language)} className='block'>
          <h3
            title={title}
            className='line-clamp-2 h-[2.6rem] break-words overflow-hidden font-display text-[15px] leading-snug text-ink'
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
          {!priced ? (
            <PriceNotice state={priceState} />
          ) : onSale ? (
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
        {canBuy || canQuote ? (
          <div className='mt-3 flex justify-center gap-2 xl:hidden'>
            {renderActionButtons()}
          </div>
        ) : null}
      </div>
    </motion.article>
  );
}

function CartIcon() {
  return (
    <svg
      width='19'
      height='19'
      viewBox='0 0 24 24'
      fill='none'
      aria-hidden
      className='shrink-0'
    >
      <path
        d='M3 4h2l2.2 10.1a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 1.9-1.4L20 8H6'
        stroke='currentColor'
        strokeWidth='1.6'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M9 20h.01M17 20h.01'
        stroke='currentColor'
        strokeWidth='2.4'
        strokeLinecap='round'
      />
    </svg>
  );
}

function ShipIcon() {
  return (
    <svg
      width='19'
      height='19'
      viewBox='0 0 24 24'
      fill='none'
      aria-hidden
      className='shrink-0'
    >
      <path
        d='M4 16h16l-2.2 4H6.2L4 16Z'
        stroke='currentColor'
        strokeWidth='1.6'
        strokeLinejoin='round'
      />
      <path
        d='M7 16V5h7v11M14 9h3l3 4v3M3 22c1.5-1 2.5-1 4 0s2.5 1 4 0 2.5-1 4 0 2.5 1 4 0 2.5-1 4 0'
        stroke='currentColor'
        strokeWidth='1.6'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}
