'use client';

import Link from 'next/link';
import { useGetOrdersQuery } from '@/services/api';
import { formatMoney, vatLabel } from '@/utils/money';
import { t } from '@/i18n/dictionary';
import { useShopCurrency } from '@/hooks/useShopCurrency';

export function OrderConfirmationPage({ orderId }: { orderId: string }) {
  const { language, rates, format } = useShopCurrency();
  const copy = t(language);
  const { data } = useGetOrdersQuery();
  const order = data?.data.data.find((item) => item._id === orderId) ?? data?.data.data[0];
  const display = order?.currency
    ? formatMoney(order.total, order.currency, language, rates)
    : format(order?.total ?? 0);

  return (
    <section className="mx-auto max-w-xl px-6 py-20 text-center">
      <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">{copy.checkout.success}</p>
      <h1 className="mt-3 font-display text-4xl">{order?.orderNumber ?? '—'}</h1>
      {order ? (
        <p className="mt-4 text-sm text-ink-muted">
          {display} {vatLabel(language, false)}
        </p>
      ) : null}
      <Link href="/products" className="mt-8 inline-block text-sm underline">
        {copy.cart.continue}
      </Link>
    </section>
  );
}
