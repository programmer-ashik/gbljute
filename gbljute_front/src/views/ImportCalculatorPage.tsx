'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { hydrateQuote, useAppDispatch, useAppSelector } from '@/store';
import { readQuoteDraft } from '@/store/quoteSlice';
import { t } from '@/i18n/dictionary';
import { shippingText } from '@/i18n/shipping';
import { ShipmentPlanner } from '@/components/wholesale/ShipmentPlanner';
import { LandedCostCalculator } from '@/components/wholesale/LandedCostCalculator';
import { CartonLine } from '@/components/wholesale/CartonLine';
import { useShipmentPlan } from '@/components/wholesale/useShipmentPlan';
import { quoteItemName, quoteLineKey } from '@/utils/quoteLine';

/**
 * Landed cost for the products in the buyer's quotation, with the buyer's own freight and
 * import figures. The admin's rates pre-fill it only when the admin chose "Use my rates".
 */
export function ImportCalculatorPage() {
  const language = useAppSelector((state) => state.locale.language);
  const items = useAppSelector((state) => state.quote.items);
  const dispatch = useAppDispatch();
  const copy = t(language);
  const shippingCopy = shippingText(language);
  const plan = useShipmentPlan(items);
  // The quotation lives in localStorage: render it only after mount to match the server HTML.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    dispatch(hydrateQuote(readQuoteDraft()));
    setReady(true);
  }, [dispatch]);

  return (
    <section className="mx-auto max-w-4xl px-6 py-14">
      <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">B2B</p>
      <h1 className="mt-3 font-display text-3xl font-semibold">{copy.importCalc.title}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-muted">{copy.importCalc.intro}</p>

      {!ready ? null : items.length === 0 ? (
        <div className="mt-10 border border-line p-6">
          <p className="max-w-xl text-sm leading-6 text-ink-muted">{shippingCopy.emptyQuote}</p>
          <Link
            href="/wholesale?catalog=1"
            className="mt-5 inline-block rounded-full bg-forest px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white"
          >
            {shippingCopy.addProducts}
          </Link>
        </div>
      ) : (
        <div className="mt-10 space-y-6">
          <div className="border border-line p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.quote.products}</h2>
              <Link href="/wholesale" className="text-xs underline underline-offset-4">
                {copy.quote.title}
              </Link>
            </div>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {items.map((item) => (
                <li key={quoteLineKey(item)} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{quoteItemName(item, language)}</p>
                    <CartonLine item={item} language={language} />
                  </div>
                  <p className="text-sm tabular-nums text-ink-muted">× {item.quantity.toLocaleString(language)}</p>
                </li>
              ))}
            </ul>
          </div>
          <ShipmentPlanner plan={plan} language={language} />
          <LandedCostCalculator plan={plan} items={items} language={language} />
        </div>
      )}
    </section>
  );
}
