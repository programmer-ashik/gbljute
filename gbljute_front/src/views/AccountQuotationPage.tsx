'use client';

import Link from 'next/link';
import { useAppSelector } from '@/store';
import { API_BASE_URL } from '@/utils/constants';
import { t } from '@/i18n/dictionary';
import { fillCopy, quotationText } from '@/i18n/quotations';
import { useGetMyQuotationQuery } from '@/services/api';
import { HistorySection } from '@/components/quotations/HistorySection';
import { MessagesSection } from '@/components/quotations/MessagesSection';
import { OfferSection, latestOf } from '@/components/quotations/OfferSection';
import { ProofsSection } from '@/components/quotations/ProofsSection';
import { SamplesSection } from '@/components/quotations/SamplesSection';
import { StageBar } from '@/components/quotations/StageBar';
import { Pill, btnPrimary, btnSecondary, dateFormat, type PillTone } from '@/components/quotations/shared';
import { useReorder } from '@/components/quotations/useReorder';
import type { BuyerQuotationStatus } from '@/i18n/quotations';

/** Statuses whose PDF carries the team's prices (the server refuses the others). */
const HAS_PDF = new Set<BuyerQuotationStatus>(['quoted', 'negotiating', 'accepted', 'sample', 'order']);

export const statusTone = (status: BuyerQuotationStatus): PillTone =>
  status === 'accepted' || status === 'order'
    ? 'success'
    : status === 'quoted' || status === 'negotiating'
      ? 'attention'
      : status === 'declined' || status === 'expired'
        ? 'neutral'
        : 'info';

/** One quotation in the buyer's account: offer, answer, design approval, samples, messages and history. */
export function AccountQuotationPage({ id }: { id: string }) {
  const language = useAppSelector((state) => state.locale.language);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const sessionChecked = useAppSelector((state) => state.auth.sessionChecked);
  const copy = quotationText(language);
  const base = t(language);
  const { data, isLoading, isError, refetch } = useGetMyQuotationQuery(id, { skip: !isAuthenticated, refetchOnFocus: true });
  const { reorder, busy } = useReorder(copy, language);
  const quotation = data?.data;
  const onStale = () => void refetch();

  if (!sessionChecked || (isAuthenticated && isLoading)) {
    return <section className="mx-auto max-w-4xl px-6 py-20 text-ink-muted" aria-busy="true">…</section>;
  }

  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="font-display text-3xl">{base.account.quotations}</h1>
        <p className="mt-4 text-sm text-ink-muted">{base.quote.needLoginAccount}</p>
        <Link href={`/login?next=${encodeURIComponent(`/account/quotations/${id}`)}`} className={`${btnPrimary} mt-6`}>
          {base.nav.login}
        </Link>
      </section>
    );
  }

  if (isError || !quotation) {
    return (
      <section className="mx-auto max-w-xl px-6 py-20 text-center">
        <p className="text-ink">{copy.loadError}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" className={btnPrimary} onClick={() => void refetch()}>
            {copy.retry}
          </button>
          <Link href="/account/quotations" className={btnSecondary}>
            {copy.back}
          </Link>
        </div>
      </section>
    );
  }

  const dates = dateFormat(language);
  const latest = latestOf(quotation.versions);
  const needsAnswer =
    (quotation.status === 'quoted' || quotation.status === 'negotiating') && latest?.by === 'staff' && latest.status === 'open';
  const help = needsAnswer ? copy.statusHelp.quoted : quotation.status === 'negotiating' ? copy.waitingForUs : copy.statusHelp[quotation.status];
  const showPdf = HAS_PDF.has(quotation.status) && !quotation.pricesHidden;

  return (
    <article className="mx-auto max-w-4xl px-6 py-14" aria-labelledby="quotation-title">
      <nav aria-label="Breadcrumb">
        <Link href="/account/quotations" className="text-xs uppercase tracking-[0.16em] text-ink-muted underline-offset-4 hover:text-ink hover:underline">
          ← {copy.back}
        </Link>
      </nav>

      <header className="mt-6 flex flex-wrap items-start justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 id="quotation-title" className="font-display text-3xl font-semibold" dir="ltr">
              {quotation.quotationNumber}
            </h1>
            <Pill tone={statusTone(quotation.status)}>{copy.status[quotation.status]}</Pill>
          </div>
          <p className="mt-2 text-sm text-ink-muted">{fillCopy(copy.received, { date: dates.format(new Date(quotation.createdAt)) })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {showPdf && (
            <>
              <a href={`${API_BASE_URL}/quotations/${quotation._id}/pdf?inline=1`} target="_blank" rel="noopener noreferrer" className="text-xs uppercase tracking-[0.14em] underline underline-offset-4">
                {base.quote.previewPdf}
                <span className="sr-only"> {copy.opensNewTab}</span>
              </a>
              <a href={`${API_BASE_URL}/quotations/${quotation._id}/pdf`} className="text-xs uppercase tracking-[0.14em] underline underline-offset-4">
                {base.quote.downloadPdf}
              </a>
            </>
          )}
          {quotation.status !== 'draft' && (
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => void reorder(quotation)}>
              {copy.reorder}
            </button>
          )}
        </div>
      </header>

      <div className="mt-10 space-y-4">
        <StageBar status={quotation.status} copy={copy} />
        <p className={`text-sm leading-6 ${needsAnswer ? 'border-s-2 border-jute bg-sand/40 px-4 py-3 text-ink' : 'text-ink-muted'}`}>{help}</p>
      </div>

      <div className="mt-10 space-y-12">
        <OfferSection quotation={quotation} copy={copy} language={language} onStale={onStale} />
        <ProofsSection quotation={quotation} copy={copy} language={language} onStale={onStale} />
        <SamplesSection quotation={quotation} copy={copy} language={language} onStale={onStale} />
        {quotation.status !== 'draft' && <MessagesSection quotation={quotation} copy={copy} language={language} />}
        <HistorySection quotation={quotation} copy={copy} language={language} />
      </div>
    </article>
  );
}
