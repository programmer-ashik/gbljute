"use client";

import Link from "next/link";
import { useAppDispatch, useAppSelector } from "@/store";
import { removeGuestItem, updateGuestQuantity } from "@/store";
import {
  useGetCartQuery,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from "@/services/api";
import { vatLabel } from "@/utils/money";
import { productImageSrc } from "@/utils/product";
import { getProductTitle } from "@/utils/productDisplay";
import { t } from "@/i18n/dictionary";
import { useQuoteFromCart } from "@/hooks/useQuoteFromCart";
import { useShopCurrency } from "@/hooks/useShopCurrency";
import { usePriceAccess } from "@/hooks/usePriceAccess";
import { PriceNotice } from "@/components/product/PriceNotice";

export function CartPage() {
  const dispatch = useAppDispatch();
  const { language, format } = useShopCurrency();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const guestItems = useAppSelector((state) => state.guestCart.items);
  const copy = t(language);
  const { data } = useGetCartQuery(undefined, { skip: !isAuthenticated });
  const [updateItem] = useUpdateCartItemMutation();
  const [removeItem] = useRemoveCartItemMutation();
  const { goToQuotation, pending } = useQuoteFromCart();

  const lines = isAuthenticated
    ? (data?.data.items ?? []).map((item) => {
        const product =
          typeof item.product === "object"
            ? item.product
            : { _id: String(item.product), name: item.variant.sku };
        return {
          sku: item.variant.sku,
          // The line id tells a plain and a branded line of the same SKU apart.
          lineKey: item.lineId ?? item.variant.sku,
          name: getProductTitle(product, language) || item.variant.sku,
          image: productImageSrc(product.images?.[0]),
          quantity: item.quantity,
          price: item.price,
        };
      })
    : guestItems.map((item) => ({
        sku: item.variant.sku,
        lineKey: item.variant.sku,
        name: item.name,
        image: item.image,
        quantity: item.quantity,
        price: item.price,
      }));

  const subtotal = lines.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  // The server leaves prices out until the buyer is approved.
  const { canSee } = usePriceAccess();
  const priced =
    canSee && lines.every((item) => typeof item.price === "number" && Number.isFinite(item.price));

  return (
    <section className='mx-auto max-w-4xl min-h-screen px-6 py-16'>
      <h1 className='font-display text-4xl font-semibold text-center'>
        {copy.cart.title}
      </h1>

      {lines.length === 0 ? (
        <div className='mt-10 min-h-screen mx-auto min-w-2xl text-center'>
          <p className='text-ink-muted'>{copy.cart.empty}</p>
          <Link
            href='/products'
            className='mt-4 inline-block text-sm underline'
          >
            {copy.cart.continue}
          </Link>
        </div>
      ) : (
        <>
          <ul className='mt-10 divide-y divide-line border-y border-line'>
            {lines.map((item) => (
              <li key={item.lineKey} className='flex items-center gap-4 py-6'>
                <div className='h-24 w-20 shrink-0 overflow-hidden bg-sand'>
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className='h-full w-full object-cover'
                    />
                  ) : null}
                </div>
                <div className='flex-1'>
                  <p className='font-display'>{item.name}</p>
                  {priced ? (
                    <p className='mt-1 text-sm text-ink-muted'>
                      {format(item.price)}{" "}
                      {vatLabel(language, false)}
                    </p>
                  ) : null}
                  <div className='mt-3 flex items-center gap-3'>
                    <input
                      type='number'
                      min={1}
                      value={item.quantity}
                      onChange={(event) => {
                        const quantity = Number(event.target.value);
                        if (isAuthenticated) {
                          void updateItem({ sku: item.lineKey, quantity });
                        } else {
                          dispatch(
                            updateGuestQuantity({ sku: item.sku, quantity }),
                          );
                        }
                      }}
                      className='w-16 border-b border-line bg-transparent py-1 text-sm outline-none'
                    />
                    <button
                      type='button'
                      onClick={() => {
                        if (isAuthenticated) void removeItem(item.lineKey);
                        else dispatch(removeGuestItem(item.sku));
                      }}
                      className='text-xs uppercase tracking-[0.14em] text-ink-muted'
                    >
                      {copy.cart.remove}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {!priced ? <PriceNotice state='locked' variant='block' className='mt-8' /> : null}
          <div className='mt-8 flex flex-wrap items-center justify-between gap-4'>
            {priced ? (
              <p className='text-sm'>
                {copy.cart.subtotal}: {format(subtotal)}{" "}
                {vatLabel(language, false)}
              </p>
            ) : (
              <span />
            )}
            <div className='flex flex-wrap gap-3'>
              <button
                type='button'
                onClick={() => void goToQuotation()}
                disabled={pending}
                className='rounded-full border border-ink px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] disabled:opacity-40'
              >
                {copy.cart.quotation}
              </button>
              {priced ? (
                <Link
                  href='/checkout'
                  className='rounded-full bg-ink px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-canvas'
                >
                  {copy.cart.checkout}
                </Link>
              ) : null}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
