'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { logout, useAppDispatch, useAppSelector } from '@/store';
import { API_BASE_URL } from '@/utils/constants';
import { t } from '@/i18n/dictionary';
import { useGetMyQuotationsQuery, useLogoutMutation } from '@/services/api';
import { useShopCurrency } from '@/hooks/useShopCurrency';

export function AccountQuotationsPage() {
  const { language, format } = useShopCurrency('b2b');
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
          {rows.map((row) => (
            <li key={row._id} className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div>
                <p className="font-medium">{row.quotationNumber}</p>
                <p className="text-xs uppercase tracking-[0.14em] text-ink-muted">{row.status}</p>
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                {format(row.total)} · {row.totalCbm.toFixed(4)} CBM
              </div>
              <a
                href={`${API_BASE_URL}/quotations/${row._id}/pdf?inline=1`}
                target="_blank"
                rel="noreferrer"
                className="text-xs uppercase tracking-[0.14em] underline"
              >
                {copy.quote.previewPdf}
              </a>
              <a
                href={`${API_BASE_URL}/quotations/${row._id}/pdf`}
                className="text-xs uppercase tracking-[0.14em] underline"
              >
                {copy.quote.downloadPdf}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
