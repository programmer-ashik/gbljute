'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { logout, useAppDispatch, useAppSelector } from '@/store';
import { t } from '@/i18n/dictionary';
import { useGetMyQuotationsQuery, useLogoutMutation } from '@/services/api';
import { fillCopy, quotationText } from '@/i18n/quotations';
import { latestOf } from '@/components/quotations/OfferSection';
import { Pill, dateFormat, localeOf, moneyFormat } from '@/components/quotations/shared';
import { statusTone } from '@/views/AccountQuotationPage';
import type { BuyerQuotation } from '@/types/quotation';
import { AccountTabs } from '@/components/account/AccountTabs';

const PRICED = new Set(['quoted', 'negotiating', 'accepted', 'sample', 'order']);

/** What the buyer should look at first on a row, if anything. */
const needsReply = (row: BuyerQuotation) => {
  const latest = latestOf(row.versions);
  const offer = (row.status === 'quoted' || row.status === 'negotiating') && latest?.by === 'staff' && latest.status === 'open';
  const proof = (row.proofs ?? []).some((item) => item.status === 'pending');
  const sample = (row.samples ?? []).some((item) => item.status === 'quoted' || item.status === 'sent');
  return offer || proof || sample;
};

export function AccountQuotationsPage() {
  const language = useAppSelector((state) => state.locale.language);
  const qcopy = quotationText(language);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const sessionChecked = useAppSelector((state) => state.auth.sessionChecked);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [logoutRequest, { isLoading: signingOut }] = useLogoutMutation();
  const copy = t(language);

  const signOut = async () => {
    try {
      // Clears the httpOnly session cookies on the server.
      await logoutRequest().unwrap();
    } catch {
      // Clear the local session even if the server call fails.
    } finally {
      dispatch(logout());
      router.push('/');
    }
  };
  const { data, isLoading } = useGetMyQuotationsQuery(undefined, {
    skip: !isAuthenticated,
  });
  const rows = data?.data?.data ?? [];

  if (!sessionChecked) {
    return <section className="mx-auto max-w-xl px-6 py-20 text-center text-ink-muted" aria-busy="true">…</section>;
  }

  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="font-display text-3xl">{copy.account.quotations}</h1>
        <p className="mt-4 text-sm text-ink-muted">{copy.quote.needLoginAccount}</p>
        <Link
          href="/login?next=/account/quotations"
          className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-xs uppercase tracking-[0.18em] text-canvas"
        >
          {copy.nav.login}
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl px-6 py-14">
      <AccountTabs />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-sage-dark">B2B</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">{copy.account.quotations}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void signOut()}
            disabled={signingOut}
            className="rounded-full border border-line px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-ink hover:bg-sand/60 disabled:opacity-60"
          >
            {copy.nav.logout}
          </button>
          <Link
            href="/wholesale"
            className="rounded-full bg-ink px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-canvas"
          >
            {copy.account.newQuotation}
          </Link>
        </div>
      </div>
      {isLoading ? (
        <p className="mt-10 text-ink-muted">…</p>
      ) : rows.length === 0 ? (
        <p className="mt-10 text-ink-muted">{copy.quote.empty}</p>
      ) : (
        <ul className="mt-10 divide-y divide-line border-y border-line">
          {rows.map((row) => {
            const unread = row.unreadForBuyer ?? 0;
            const priced = PRICED.has(row.status) && !row.pricesHidden && typeof row.total === 'number';
            return (
              <li key={row._id} className="grid gap-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/account/quotations/${row._id}`}
                      className="font-medium text-ink underline-offset-4 hover:underline"
                      dir="ltr"
                    >
                      {row.quotationNumber}
                    </Link>
                    <Pill tone={statusTone(row.status)}>{qcopy.status[row.status] ?? row.status}</Pill>
                    {needsReply(row) && <Pill tone="attention">{qcopy.needsYou}</Pill>}
                    {unread > 0 && <Pill tone="info">{fillCopy(qcopy.newMessages, { n: unread })}</Pill>}
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {fillCopy(qcopy.received, { date: dateFormat(language).format(new Date(row.createdAt)) })} ·{' '}
                    {row.totalCbm.toLocaleString(localeOf(language), { maximumFractionDigits: 3 })} m³
                  </p>
                </div>
                <p className="text-sm font-medium tabular-nums text-ink sm:text-end">
                  {priced ? moneyFormat(language, row.currency ?? 'EUR').format(row.total) : ''}
                </p>
                <Link
                  href={`/account/quotations/${row._id}`}
                  className="text-xs uppercase tracking-[0.14em] underline underline-offset-4"
                  aria-label={`${qcopy.view} ${row.quotationNumber}`}
                >
                  {qcopy.view}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
