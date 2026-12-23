'use client';

import Link from 'next/link';
import { useAppSelector } from '@/store';
import { t } from '@/i18n/dictionary';
import { useGetOrdersQuery } from '@/services/api';
import { fillCopy } from '@/i18n/quotations';
import { ORDER_STEPS, orderText } from '@/i18n/orders';
import { Pill, dateFormat, moneyFormat, type PillTone } from '@/components/quotations/shared';
import { AccountTabs } from '@/components/account/AccountTabs';
import type { OrderStatus } from '@/types';

export const orderTone = (status: OrderStatus): PillTone =>
  status === 'delivered' ? 'success' : status === 'cancelled' ? 'danger' : status === 'shipped' ? 'attention' : 'info';

/** The buyer's orders, newest first, each linking to its tracking page. */
export function AccountOrdersPage() {
  const language = useAppSelector((state) => state.locale.language);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const sessionChecked = useAppSelector((state) => state.auth.sessionChecked);
  const copy = orderText(language);
  const { data, isLoading } = useGetOrdersQuery(undefined, { skip: !isAuthenticated });
  const rows = data?.data?.data ?? [];

  if (!sessionChecked) {
    return <section className="mx-auto max-w-xl px-6 py-20 text-center text-ink-muted" aria-busy="true">…</section>;
  }
  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="font-display text-3xl">{copy.title}</h1>
        <p className="mt-4 text-sm text-ink-muted">{copy.loginNeeded}</p>
        <Link href="/login?next=/account/orders" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-xs uppercase tracking-[0.18em] text-canvas">
          {t(language).nav.login}
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl px-6 py-14">
      <AccountTabs />
      <h1 className="font-display text-3xl font-semibold">{copy.title}</h1>
      {isLoading ? (
        <p className="mt-10 text-ink-muted">…</p>
      ) : rows.length === 0 ? (
        <p className="mt-10 text-ink-muted">{copy.empty}</p>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {rows.map((order) => {
            const step = ORDER_STEPS.indexOf(order.status);
            const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
            return (
              <li key={order._id} className="grid gap-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/account/orders/${order._id}`} className="font-medium text-ink underline-offset-4 hover:underline" dir="ltr">
                      {order.orderNumber}
                    </Link>
                    <Pill tone={orderTone(order.status)}>{copy.status[order.status]}</Pill>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {fillCopy(copy.placed, { date: dateFormat(language).format(new Date(order.createdAt)) })} · {fillCopy(copy.items, { n: pieces })}
                  </p>
                  {order.status !== 'cancelled' && step >= 0 ? (
                    <div className="mt-2 flex max-w-xs gap-1" aria-hidden="true">
                      {ORDER_STEPS.map((status, index) => (
                        <span key={status} className={`h-1 flex-1 rounded-full ${index <= step ? 'bg-forest' : 'bg-line'}`} />
                      ))}
                    </div>
                  ) : null}
                </div>
                <p className="text-sm font-medium tabular-nums text-ink sm:text-end">
                  {moneyFormat(language, order.currency ?? 'EUR').format(order.total)}
                </p>
                <Link href={`/account/orders/${order._id}`} className="text-xs uppercase tracking-[0.14em] underline underline-offset-4" aria-label={`${copy.view} ${order.orderNumber}`}>
                  {copy.view}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
