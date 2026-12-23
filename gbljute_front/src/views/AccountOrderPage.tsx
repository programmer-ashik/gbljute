'use client';

import Link from 'next/link';
import { useAppSelector } from '@/store';
import { t } from '@/i18n/dictionary';
import { useGetOrderQuery } from '@/services/api';
import { fillCopy } from '@/i18n/quotations';
import { ORDER_STEPS, orderText } from '@/i18n/orders';
import { Pill, dateFormat, dateTimeFormat, moneyFormat } from '@/components/quotations/shared';
import { orderTone } from '@/views/AccountOrdersPage';
import type { Order, OrderTimelineEntry } from '@/types';

/** Only http(s) links are opened, so a stored value can never run script. */
const safeUrl = (value?: string) => {
  try {
    const url = new URL(value ?? '');
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
};

/** One order in the buyer's account: progress, shipment tracking, history, items and totals. */
export function AccountOrderPage({ id }: { id: string }) {
  const language = useAppSelector((state) => state.locale.language);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const sessionChecked = useAppSelector((state) => state.auth.sessionChecked);
  const copy = orderText(language);
  const { data, isLoading, isError } = useGetOrderQuery(id, { skip: !isAuthenticated });
  const order = data?.data;

  if (!sessionChecked || (isAuthenticated && isLoading)) {
    return <section className="mx-auto max-w-xl px-6 py-20 text-center text-ink-muted" aria-busy="true">…</section>;
  }
  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="font-display text-3xl">{copy.title}</h1>
        <p className="mt-4 text-sm text-ink-muted">{copy.loginNeeded}</p>
        <Link href={`/login?next=${encodeURIComponent(`/account/orders/${id}`)}`} className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-xs uppercase tracking-[0.18em] text-canvas">
          {t(language).nav.login}
        </Link>
      </section>
    );
  }
  if (isError || !order) {
    return (
      <section className="mx-auto max-w-xl px-6 py-20 text-center">
        <p className="text-ink-muted">{copy.notFound}</p>
        <Link href="/account/orders" className="mt-6 inline-block text-xs uppercase tracking-[0.16em] underline">{copy.back}</Link>
      </section>
    );
  }

  const money = moneyFormat(language, order.currency ?? 'EUR');
  const dates = dateFormat(language);
  const times = dateTimeFormat(language);
  const cancelled = order.status === 'cancelled';
  const step = ORDER_STEPS.indexOf(order.status);
  const reachedAt = (status: Order['status']) =>
    order.timeline?.filter((entry) => entry.type === 'status' && entry.status === status).at(-1)?.at;
  const trackingLink = safeUrl(order.trackingUrl);
  const eventLabel = (entry: OrderTimelineEntry) =>
    entry.type === 'status' && entry.status ? copy.status[entry.status] : copy.event[entry.type as 'created' | 'tracking' | 'refunded'];

  return (
    <article className="mx-auto max-w-4xl px-6 py-14" aria-labelledby="order-title">
      <nav aria-label="Breadcrumb">
        <Link href="/account/orders" className="text-xs uppercase tracking-[0.16em] text-ink-muted underline-offset-4 hover:text-ink hover:underline">
          ← {copy.back}
        </Link>
      </nav>

      <header className="mt-6 flex flex-wrap items-center gap-3">
        <h1 id="order-title" className="font-display text-3xl font-semibold" dir="ltr">{order.orderNumber}</h1>
        <Pill tone={orderTone(order.status)}>{copy.status[order.status]}</Pill>
      </header>
      <p className="mt-2 text-sm text-ink-muted">{fillCopy(copy.placed, { date: dates.format(new Date(order.createdAt)) })}</p>

      <section aria-labelledby="order-progress" className="mt-10">
        <h2 id="order-progress" className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">{copy.progress}</h2>
        {cancelled ? (
          <p className="mt-4 rounded-lg border border-red-800/20 bg-red-50 px-4 py-3 text-sm text-red-900">{copy.cancelledNote}</p>
        ) : (
          <ol className="mt-5 grid gap-4 sm:grid-cols-5">
            {ORDER_STEPS.map((status, index) => {
              const done = index <= step;
              const at = index === 0 ? order.createdAt : reachedAt(status);
              return (
                <li key={status} className="flex gap-3 sm:block" aria-current={index === step ? 'step' : undefined}>
                  <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold sm:mt-0 ${done ? 'border-forest bg-forest text-white' : 'border-line bg-canvas text-ink-muted'}`}>
                    {done ? '✓' : index + 1}
                  </span>
                  <div className="sm:mt-2">
                    <p className={`text-sm ${done ? 'font-medium text-ink' : 'text-ink-muted'}`}>{copy.status[status]}</p>
                    {done && at ? <p className="text-xs text-ink-muted">{dates.format(new Date(at))}</p> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {order.partiallyFulfilled && !cancelled ? <p className="mt-4 text-sm text-ink-muted">{copy.partial}</p> : null}
      </section>

      <section aria-labelledby="order-tracking" className="mt-10 rounded-xl border border-line bg-white/60 p-5">
        <h2 id="order-tracking" className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">{copy.tracking}</h2>
        {order.carrier || order.trackingNumber || trackingLink ? (
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <dt className="text-xs text-ink-muted">{copy.carrier}</dt>
              <dd className="mt-1 font-medium">{order.carrier || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">{copy.trackingNumber}</dt>
              <dd className="mt-1 font-medium" dir="ltr">{order.trackingNumber || '—'}</dd>
            </div>
            {trackingLink ? (
              <a href={trackingLink} target="_blank" rel="noopener noreferrer" className="inline-block rounded-full bg-forest px-5 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-forest-deep">
                {copy.trackParcel} ↗
              </a>
            ) : null}
          </dl>
        ) : (
          <p className="mt-3 text-sm text-ink-muted">{copy.noTracking}</p>
        )}
      </section>

      <section aria-labelledby="order-items" className="mt-10">
        <h2 id="order-items" className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">{copy.itemsTitle}</h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {order.items.map((item, index) => (
            <li key={`${item.variant?.sku ?? ''}-${index}`} className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-6">
              <div className="min-w-0">
                <p className="font-medium text-ink">{item.name}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  {[item.variant?.color ? `${copy.colour}: ${item.variant.color}` : '', item.variant?.size && item.variant.size !== 'ONE' ? `${copy.size}: ${item.variant.size}` : '', item.variant?.sku ?? '']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <p className="text-sm text-ink-muted tabular-nums">{copy.quantity} {item.quantity}</p>
              <p className="text-sm font-medium tabular-nums sm:text-end">{money.format(item.price * item.quantity)}</p>
            </li>
          ))}
        </ul>
        <dl className="ms-auto mt-4 grid max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm">
          <dt className="text-ink-muted">{copy.subtotal}</dt><dd className="text-end tabular-nums">{money.format(order.subtotal)}</dd>
          {order.discount ? (<><dt className="text-ink-muted">{copy.discount}</dt><dd className="text-end tabular-nums">−{money.format(order.discount)}</dd></>) : null}
          <dt className="text-ink-muted">{copy.shipping}</dt><dd className="text-end tabular-nums">{money.format(order.shippingCost)}</dd>
          {order.tax ? (<><dt className="text-ink-muted">{copy.tax}</dt><dd className="text-end tabular-nums">{money.format(order.tax)}</dd></>) : null}
          <dt className="font-semibold">{copy.total}</dt><dd className="text-end font-semibold tabular-nums">{money.format(order.total)}</dd>
        </dl>
      </section>

      <div className="mt-10 grid gap-8 sm:grid-cols-2">
        <section aria-labelledby="order-address">
          <h2 id="order-address" className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">{copy.shipTo}</h2>
          <address className="mt-3 text-sm not-italic leading-relaxed text-ink">
            {order.shippingAddress.fullName}<br />
            {order.shippingAddress.street}<br />
            {[order.shippingAddress.postalCode, order.shippingAddress.city].filter(Boolean).join(' ')}
            {order.shippingAddress.state ? `, ${order.shippingAddress.state}` : ''}<br />
            {order.shippingAddress.country}
          </address>
          <p className="mt-4 text-sm"><span className="text-ink-muted">{copy.payment}:</span> {copy.paymentStatus[order.paymentStatus] ?? order.paymentStatus}</p>
        </section>
        {order.timeline?.length ? (
          <section aria-labelledby="order-history">
            <h2 id="order-history" className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">{copy.history}</h2>
            <ol className="mt-3 space-y-2 border-s border-line ps-4 text-sm">
              {[...order.timeline].reverse().map((entry, index) => (
                <li key={`${entry.at}-${index}`}>
                  <p className="text-ink">{eventLabel(entry)}</p>
                  <p className="text-xs text-ink-muted">{times.format(new Date(entry.at))}</p>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </article>
  );
}
