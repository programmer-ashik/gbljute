'use client';

import { useId, useState } from 'react';
import { toast } from 'react-toastify';
import { useAcceptQuotationMutation, useCounterQuotationMutation, useDeclineQuotationMutation } from '@/services/api';
import { fillCopy, type QuotationCopy } from '@/i18n/quotations';
import type { Language } from '@/types';
import type { BuyerQuotation, BuyerQuotationLine, BuyerQuoteVersion } from '@/types/quotation';
import { FieldError, Section, btnPrimary, btnQuiet, btnSecondary, dateFormat, errorText, inputClass, isStale, labelClass, localeOf, moneyFormat } from './shared';

const PRICED = new Set(['quoted', 'negotiating', 'accepted', 'sample', 'order', 'expired']);

export const latestOf = (versions: BuyerQuoteVersion[] = [], by?: 'staff' | 'buyer') =>
  versions.filter((version) => !by || version.by === by).reduce<BuyerQuoteVersion | undefined>((best, item) => (!best || item.number > best.number ? item : best), undefined);

interface Props {
  quotation: BuyerQuotation;
  copy: QuotationCopy;
  language: Language;
  onStale: () => void;
}

/** The current offer with its prices and terms, and the buyer's answer to it. */
export function OfferSection({ quotation, copy, language, onStale }: Props) {
  const [mode, setMode] = useState<'idle' | 'accept' | 'counter' | 'decline'>('idle');
  const [accept, { isLoading: accepting }] = useAcceptQuotationMutation();
  const [decline, { isLoading: declining }] = useDeclineQuotationMutation();
  const [reason, setReason] = useState('');
  const money = moneyFormat(language, quotation.currency ?? 'EUR');
  const dates = dateFormat(language);
  const latest = latestOf(quotation.versions);
  const offer = latestOf(quotation.versions, 'staff');
  const priced = PRICED.has(quotation.status) && quotation.items.every((item) => typeof item.unitPrice === 'number');
  const expired = Boolean(latest?.validUntil && new Date(latest.validUntil).getTime() < Date.now());
  const canRespond =
    (quotation.status === 'quoted' || quotation.status === 'negotiating') && latest?.by === 'staff' && latest.status === 'open' && !expired;
  const waiting = latest?.by === 'buyer' && latest.status === 'open';
  const reasonId = useId();

  const fail = (error: unknown) => {
    toast.error(errorText(error, copy));
    if (isStale(error)) onStale();
  };

  const confirmAccept = async () => {
    if (!latest) return;
    try {
      await accept({ id: quotation._id, version: latest.number }).unwrap();
      toast.success(copy.accepted);
      setMode('idle');
    } catch (error) {
      fail(error);
    }
  };

  const confirmDecline = async () => {
    try {
      await decline({ id: quotation._id, reason: reason.trim() || undefined }).unwrap();
      toast.success(copy.declined);
      setMode('idle');
    } catch (error) {
      fail(error);
    }
  };

  const terms = offer?.terms;
  const termRows = [
    [copy.terms.leadTime, terms?.leadTime],
    [copy.terms.payment, terms?.payment],
    [copy.terms.other, terms?.other],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <Section
      id="offer"
      title={priced && offer ? `${copy.offerTitle} · ${fillCopy(copy.version, { n: offer.number })}` : copy.requestTitle}
      intro={!priced ? copy.pricesPending : undefined}
      aside={
        priced && offer?.validUntil ? (
          <p className="text-sm text-ink-muted">{fillCopy(copy.validUntil, { date: dates.format(new Date(offer.validUntil)) })}</p>
        ) : undefined
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-start text-xs uppercase tracking-[0.14em] text-ink-muted">
              <th scope="col" className="py-2 pe-4 text-start font-medium">{copy.product}</th>
              <th scope="col" className="py-2 pe-4 text-end font-medium">{copy.quantity}</th>
              {priced && <th scope="col" className="py-2 pe-4 text-end font-medium">{copy.unitPrice}</th>}
              {priced && <th scope="col" className="py-2 text-end font-medium">{copy.lineTotal}</th>}
            </tr>
          </thead>
          <tbody>
            {quotation.items.map((item, index) => (
              <tr key={item.lineId ?? index} className="border-b border-line/70 align-top">
                <td className="py-3 pe-4">
                  <LineName item={item} />
                </td>
                <td className="py-3 pe-4 text-end tabular-nums">{item.quantity.toLocaleString(localeOf(language))}</td>
                {priced && (
                  <td className="py-3 pe-4 text-end tabular-nums">
                    {item.priceSource === 'on-request' ? copy.onRequest : money.format(item.unitPrice ?? 0)}
                  </td>
                )}
                {priced && (
                  <td className="py-3 text-end font-medium tabular-nums">
                    {item.priceSource === 'on-request' ? '–' : money.format(item.lineTotal ?? 0)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          {priced && (
            <tfoot className="text-sm">
              {(quotation.portChargesTotal ?? 0) > 0 && (
                <>
                  <tr>
                    <td colSpan={3} className="pt-4 pe-4 text-end text-ink-muted">{copy.products}</td>
                    <td className="pt-4 text-end tabular-nums">{money.format(quotation.subtotal)}</td>
                  </tr>
                  <tr>
                    <td colSpan={3} className="pt-1 pe-4 text-end text-ink-muted">{copy.portCharges}</td>
                    <td className="pt-1 text-end tabular-nums">{money.format(quotation.portChargesTotal ?? 0)}</td>
                  </tr>
                </>
              )}
              <tr>
                <td colSpan={3} className="pt-3 pe-4 text-end font-semibold">{copy.total}</td>
                <td className="pt-3 text-end text-base font-semibold tabular-nums">{money.format(quotation.total)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {priced && quotation.importCostMode && (
        <p className="mt-3 text-end text-xs text-ink-muted">
          {quotation.importCostMode === 'admin-rates' ? copy.totalRates : copy.totalBuyer}
        </p>
      )}

      {priced && (termRows.length > 0 || offer?.note) && (
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {termRows.length > 0 && (
            <dl className="space-y-3 text-sm">
              {termRows.map(([label, value]) => (
                <div key={label}>
                  <dt className={labelClass}>{label}</dt>
                  <dd className="mt-1 whitespace-pre-line text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {offer?.note && (
            <div className="border-s-2 border-jute bg-sand/40 px-4 py-3 text-sm">
              <p className={labelClass}>{copy.teamNote}</p>
              <p className="mt-1 whitespace-pre-line text-ink">{offer.note}</p>
            </div>
          )}
        </div>
      )}

      {waiting && <p className="mt-8 border-s-2 border-sage px-4 py-2 text-sm text-ink">{copy.waitingForUs}</p>}

      {canRespond && mode === 'idle' && (
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button type="button" className={btnPrimary} onClick={() => setMode('accept')}>
            {copy.accept}
          </button>
          <button type="button" className={btnSecondary} onClick={() => setMode('counter')}>
            {copy.counter}
          </button>
          <button type="button" className={`${btnQuiet} ms-auto`} onClick={() => setMode('decline')}>
            {copy.decline}
          </button>
        </div>
      )}

      {canRespond && mode === 'accept' && latest && (
        <div role="group" aria-label={copy.accept} className="mt-8 border border-forest/30 bg-forest/5 p-5">
          <p className="text-sm text-ink">{fillCopy(copy.acceptConfirm, { n: latest.number, total: money.format(quotation.total) })}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className={btnPrimary} disabled={accepting} onClick={() => void confirmAccept()}>
              {copy.acceptYes}
            </button>
            <button type="button" className={btnSecondary} onClick={() => setMode('idle')}>
              {copy.cancel}
            </button>
          </div>
        </div>
      )}

      {canRespond && mode === 'decline' && (
        <div role="group" aria-label={copy.declineTitle} className="mt-8 border border-line bg-canvas p-5">
          <p className="font-medium text-ink">{copy.declineTitle}</p>
          <label htmlFor={reasonId} className={`${labelClass} mt-4`}>
            {copy.declineReason}
          </label>
          <textarea
            id={reasonId}
            rows={3}
            maxLength={1000}
            className={`${inputClass} mt-2`}
            aria-describedby={`${reasonId}-hint`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <p id={`${reasonId}-hint`} className="mt-1 text-xs text-ink-muted">{copy.declineHint}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className={btnSecondary} disabled={declining} onClick={() => void confirmDecline()}>
              {copy.declineYes}
            </button>
            <button type="button" className={btnQuiet} onClick={() => setMode('idle')}>
              {copy.cancel}
            </button>
          </div>
        </div>
      )}

      {canRespond && mode === 'counter' && (
        <CounterForm quotation={quotation} copy={copy} language={language} onDone={() => setMode('idle')} fail={fail} />
      )}
    </Section>
  );
}

function LineName({ item }: { item: BuyerQuotationLine }) {
  const variant = [item.variant?.size && item.variant.size !== 'ONE' ? item.variant.size : '', item.variant?.color].filter(Boolean).join(' · ');
  return (
    <div className="flex gap-3">
      {item.image && /^https:\/\//i.test(item.image) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.image} alt="" className="h-12 w-10 shrink-0 border border-line object-cover" loading="lazy" />
      ) : null}
      <div className="min-w-0">
        <p className="font-medium text-ink">{item.name}</p>
        <p className="text-xs text-ink-muted">{[item.itemCode, variant].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  );
}

interface CounterRow {
  qty: string;
  target: string;
}

function CounterForm({
  quotation,
  copy,
  language,
  onDone,
  fail,
}: {
  quotation: BuyerQuotation;
  copy: QuotationCopy;
  language: Language;
  onDone: () => void;
  fail: (error: unknown) => void;
}) {
  const [counter, { isLoading }] = useCounterQuotationMutation();
  const lines = quotation.items.filter((item) => item.lineId);
  const [rows, setRows] = useState<Record<string, CounterRow>>(() =>
    Object.fromEntries(lines.map((item) => [item.lineId!, { qty: String(item.quantity), target: item.customSpec?.proposalPrice != null ? String(item.customSpec.proposalPrice) : '' }])),
  );
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const formId = useId();
  const currency = quotation.currency ?? 'EUR';

  const parsed = lines.map((item) => {
    const row = rows[item.lineId!]!;
    const qty = Number(row.qty);
    const target = row.target.trim() === '' ? null : Number(row.target);
    return {
      item,
      row,
      qty,
      target,
      qtyError: !(Number.isInteger(qty) && qty >= 1) ? copy.invalidQuantity : undefined,
      targetError: target != null && !(target >= 0) ? copy.invalidPrice : undefined,
    };
  });
  const invalid = parsed.some((line) => line.qtyError || line.targetError);

  const submit = async () => {
    setTried(true);
    if (invalid) return;
    const changes = parsed
      .filter((line) => line.qty !== line.item.quantity || line.target != null)
      .map((line) => ({
        lineId: line.item.lineId!,
        quantity: line.qty !== line.item.quantity ? line.qty : undefined,
        targetPrice: line.target ?? undefined,
      }));
    if (!changes.length && !note.trim()) {
      toast.error(copy.counterEmpty);
      return;
    }
    try {
      await counter({ id: quotation._id, lines: changes, note: note.trim() || undefined }).unwrap();
      toast.success(copy.counterSent);
      onDone();
    } catch (error) {
      fail(error);
    }
  };

  return (
    <form
      noValidate
      aria-labelledby={`${formId}-title`}
      className="mt-8 border border-line bg-white p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h3 id={`${formId}-title`} className="font-display text-lg font-semibold">
        {copy.counterTitle}
      </h3>
      <p className="mt-1 text-sm text-ink-muted">{copy.counterIntro}</p>
      <div className="mt-5 space-y-4">
        {parsed.map((line) => {
          const id = `${formId}-${line.item.lineId}`;
          return (
            <fieldset key={line.item.lineId} className="grid gap-3 border-b border-line/70 pb-4 sm:grid-cols-[minmax(0,1fr)_8rem_10rem] sm:items-start">
              <legend className="sr-only">{line.item.name}</legend>
              <div aria-hidden="true">
                <LineName item={line.item} />
              </div>
              <div>
                <label htmlFor={`${id}-qty`} className={labelClass}>
                  {copy.quantity}
                </label>
                <input
                  id={`${id}-qty`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  dir="ltr"
                  className={`${inputClass} mt-1 text-end`}
                  aria-invalid={(tried && Boolean(line.qtyError)) || undefined}
                  aria-describedby={tried && line.qtyError ? `${id}-qty-error` : undefined}
                  value={line.row.qty}
                  onChange={(event) => setRows((current) => ({ ...current, [line.item.lineId!]: { ...line.row, qty: event.target.value } }))}
                />
                <FieldError id={`${id}-qty-error`}>{tried ? line.qtyError : undefined}</FieldError>
              </div>
              <div>
                <label htmlFor={`${id}-target`} className={labelClass}>
                  {copy.target} ({currency})
                </label>
                <input
                  id={`${id}-target`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  dir="ltr"
                  className={`${inputClass} mt-1 text-end`}
                  aria-invalid={(tried && Boolean(line.targetError)) || undefined}
                  aria-describedby={tried && line.targetError ? `${id}-target-error` : undefined}
                  value={line.row.target}
                  placeholder={typeof line.item.unitPrice === 'number' ? moneyFormat(language, currency).format(line.item.unitPrice) : ''}
                  onChange={(event) => setRows((current) => ({ ...current, [line.item.lineId!]: { ...line.row, target: event.target.value } }))}
                />
                <FieldError id={`${id}-target-error`}>{tried ? line.targetError : undefined}</FieldError>
              </div>
            </fieldset>
          );
        })}
      </div>
      <label htmlFor={`${formId}-note`} className={`${labelClass} mt-5`}>
        {copy.counterNote}
      </label>
      <textarea id={`${formId}-note`} rows={3} maxLength={2000} className={`${inputClass} mt-2`} value={note} onChange={(event) => setNote(event.target.value)} />
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="submit" className={btnPrimary} disabled={isLoading}>
          {isLoading ? copy.sending : copy.counterSend}
        </button>
        <button type="button" className={btnSecondary} onClick={onDone}>
          {copy.cancel}
        </button>
      </div>
    </form>
  );
}
