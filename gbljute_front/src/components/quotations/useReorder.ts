'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';
import { setQuoteItems, useAppDispatch } from '@/store';
import { useLazyGetProductByIdQuery, useLazyGetReorderLinesQuery } from '@/services/api';
import { quoteDraftFromProduct } from '@/utils/quoteDraft';
import { fillCopy, type QuotationCopy } from '@/i18n/quotations';
import type { Language, QuoteDraftItem } from '@/types';
import type { BuyerQuotation } from '@/types/quotation';
import { errorText } from './shared';

/**
 * Copies the lines of a quotation into the buyer's quotation list (BOQ), without prices:
 * the list and the next request are priced from today's products.
 */
export function useReorder(copy: QuotationCopy, language: Language) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [getLines] = useLazyGetReorderLinesQuery();
  const [getProduct] = useLazyGetProductByIdQuery();
  const [busy, setBusy] = useState(false);

  const reorder = async (quotation: BuyerQuotation) => {
    setBusy(true);
    try {
      const { lines } = (await getLines(quotation._id).unwrap()).data;
      const drafts: QuoteDraftItem[] = [];
      const changed: string[] = [];
      for (const [index, line] of lines.entries()) {
        if (!line.available) {
          changed.push(line.name);
          continue;
        }
        const product = (await getProduct({ id: line.product, lang: language }).unwrap()).data;
        const original = quotation.items[index];
        const keepSpec = !line.issues.includes('CUSTOMIZATION_CHANGED');
        if (line.issues.length) changed.push(line.name);
        drafts.push(
          quoteDraftFromProduct(product, language, {
            quantity: line.quantity,
            unitType: line.unitType,
            // The server stored the product's own variant values, so they fit the draft's variant.
            variant: line.issues.includes('VARIANT_UNAVAILABLE') ? undefined : (line.variant as QuoteDraftItem['variant']),
            customSpec: keepSpec ? line.customSpec : undefined,
            customizedModules: keepSpec ? original?.customizedModules : undefined,
            priceOnRequest: keepSpec && original?.priceSource === 'on-request' ? true : undefined,
            cartonKey: line.cartonKey,
          }),
        );
      }
      if (!drafts.length) {
        toast.error(copy.reorderNone);
        return;
      }
      dispatch(setQuoteItems(drafts));
      toast.success(fillCopy(copy.reorderDone, { n: drafts.length }));
      if (changed.length) toast.info(fillCopy(copy.reorderIssues, { names: changed.join(', ') }), { autoClose: 10_000 });
      router.push('/wholesale');
    } catch (error) {
      toast.error(errorText(error, copy));
    } finally {
      setBusy(false);
    }
  };

  return { reorder, busy };
}
