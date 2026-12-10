'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';
import { useAppDispatch, useAppSelector } from '@/store';
import { replaceQuoteItems } from '@/store';
import { useGetCartQuery, useLazyGetProductByIdQuery } from '@/services/api';
import { t } from '@/i18n/dictionary';
import { getProductTitle } from '@/utils/productDisplay';
import { productImageSrc } from '@/utils/product';
import { quoteDraftFromProduct } from '@/utils/quoteDraft';
import type { Language, Product, QuoteDraftItem } from '@/types';

type CartLine = {
  productId: string;
  name: string;
  image?: string;
  quantity: number;
  price: number;
};

function productToDraft(
  product: Product,
  language: Language,
  quantity: number,
  unitPrice: number,
): QuoteDraftItem {
  return quoteDraftFromProduct(product, language, { quantity, unitPrice });
}

export function useQuoteFromCart() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const language = useAppSelector((state) => state.locale.language);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const guestItems = useAppSelector((state) => state.guestCart.items);
  const copy = t(language);
  const { data } = useGetCartQuery(undefined, { skip: !isAuthenticated });
  const [getProduct] = useLazyGetProductByIdQuery();
  const [pending, setPending] = useState(false);

  const lines: CartLine[] = isAuthenticated
    ? (data?.data.items ?? []).map((item) => {
        const product =
          typeof item.product === 'object'
            ? item.product
            : { _id: String(item.product), name: item.variant.sku };
        return {
          productId: product._id,
          name: getProductTitle(product, language) || item.variant.sku,
          image: productImageSrc(product.images?.[0]),
          quantity: item.quantity,
          price: item.price,
        };
      })
    : guestItems.map((item) => ({
        productId: item.productId,
        name: item.name,
        image: item.image,
        quantity: item.quantity,
        price: item.price,
      }));

  const goToQuotation = async () => {
    if (!lines.length) {
      toast.error(copy.quote.empty);
      return;
    }
    setPending(true);
    try {
      const byId: Record<string, QuoteDraftItem> = {};
      for (const line of lines) {
        let draft: QuoteDraftItem = {
          productId: line.productId,
          name: line.name,
          quantity: line.quantity,
          unitType: 'piece',
          unitPrice: line.price,
          cbmPerUnit: 0,
          image: line.image,
        };
        try {
          const result = await getProduct({ id: line.productId, lang: language }).unwrap();
          if (result.data) {
            draft = productToDraft(result.data, language, line.quantity, line.price);
          }
        } catch {
          // Keep cart-line fallback if the product cannot be loaded.
        }
        const existing = byId[draft.productId];
        if (existing) {
          existing.quantity += draft.quantity;
        } else {
          byId[draft.productId] = draft;
        }
      }
      dispatch(replaceQuoteItems(Object.values(byId)));
      toast.success(copy.quote.added);
      router.push('/wholesale');
    } finally {
      setPending(false);
    }
  };

  return { goToQuotation, pending, hasItems: lines.length > 0 };
}
