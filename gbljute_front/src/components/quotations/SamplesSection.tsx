'use client';

import { useId, useState } from 'react';
import { toast } from 'react-toastify';
import { useRequestSamplesMutation, useSampleStepMutation } from '@/services/api';
import { fillCopy, type QuotationCopy } from '@/i18n/quotations';
import type { Language } from '@/types';
import type { BuyerQuotation, BuyerSample } from '@/types/quotation';
import { FieldError, Pill, Section, btnPrimary, btnQuiet, btnSecondary, dateFormat, errorText, inputClass, isStale, labelClass, localeOf, moneyFormat, type PillTone } from './shared';

const CAN_REQUEST = new Set(['quoted', 'negotiating', 'accepted', 'sample']);
const OPEN = new Set(['requested', 'quoted', 'confirmed', 'sent']);
const TONE: Record<BuyerSample['status'], PillTone> = {
  requested: 'info',
  quoted: 'attention',
  confirmed: 'info',
  sent: 'info',
  received: 'success',
  cancelled: 'neutral',
};

interface Props {
  quotation: BuyerQuotation;
  copy: QuotationCopy;
  language: Language;
  onStale: () => void;
}

/** Sample requests: ask, confirm the cost, then give feedback once they arrive. */
export function SamplesSection({ quotation, copy, language, onStale }: Props) {
  const samples = [...(quotation.samples ?? [])].sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  const open = samples.some((sample) => OPEN.has(sample.status));
  const allowed = CAN_REQUEST.has(quotation.status);
  const [requesting, setRequesting] = useState(false);
  if (!allowed && !samples.length) return null;

  return (
    <Section
      id="samples"
      title={copy.samplesTitle}
      intro={copy.samplesIntro}
      aside={
        allowed && !open && !requesting ? (
          <button type="button" className={btnSecondary} onClick={() => setRequesting(true)}>
            {copy.sampleRequest}
          </button>
        ) : undefined
      }
    >
      {requesting && <RequestForm quotation={quotation} copy={copy} onDone={() => setRequesting(false)} onStale={onStale} />}
      {allowed && open && <p className="text-sm text-ink-muted">{copy.sampleOpen}</p>}
      {samples.length > 0 && (
        <ul className="mt-4 space-y-4">
          {samples.map((sample) => (
            <li key={sample._id}>
              <SampleCard quotation={quotation} sample={sample} copy={copy} language={language} onStale={onStale} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function RequestForm({ quotation, copy, onDone, onStale }: { quotation: BuyerQuotation; copy: QuotationCopy; onDone: () => void; onStale: () => void }) {
  const [request, { isLoading }] = useRequestSamplesMutation();
  const lines = quotation.items.filter((item) => item.lineId);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();
  const formId = useId();

  const submit = async () => {
    const chosen = lines
      .map((item) => ({ lineId: item.lineId!, quantity: Number(qty[item.lineId!] ?? ''), max: item.quantity }))
      .filter((line) => line.quantity > 0);
    const bad = chosen.find((line) => !Number.isInteger(line.quantity) || line.quantity > line.max);
    if (!chosen.length || bad) {
      setError(bad ? fillCopy(copy.sampleMax, { n: bad.max }) : copy.samplePickOne);
      return;
    }
    setError(undefined);
    try {
      await request({ id: quotation._id, lines: chosen.map(({ lineId, quantity }) => ({ lineId, quantity })), note: note.trim() || undefined }).unwrap();
      toast.success(copy.sampleRequested);
      onDone();
    } catch (err) {
      toast.error(errorText(err, copy));
      if (isStale(err)) onStale();
    }
  };

  return (
    <form
      noValidate
      aria-label={copy.sampleRequest}
      className="border border-line bg-white p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <ul className="divide-y divide-line/70">
        {lines.map((item) => {
          const id = `${formId}-${item.lineId}`;
          return (
            <li key={item.lineId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <label htmlFor={id} className="min-w-0 text-sm text-ink">
                {item.name}
                <span className="block text-xs text-ink-muted">{fillCopy(copy.sampleMax, { n: item.quantity })}</span>
              </label>
              <input
                id={id}
                type="number"
                inputMode="numeric"
                min={0}
                max={item.quantity}
                step={1}
                dir="ltr"
                placeholder="0"
                className={`${inputClass} w-24 text-end`}
                value={qty[item.lineId!] ?? ''}
                onChange={(event) => setQty((current) => ({ ...current, [item.lineId!]: event.target.value }))}
              />
            </li>
          );
        })}
      </ul>
      <FieldError id={`${formId}-error`}>{error}</FieldError>
      <label htmlFor={`${formId}-note`} className={`${labelClass} mt-4`}>
        {copy.sampleNote}
      </label>
      <textarea id={`${formId}-note`} rows={2} maxLength={2000} className={`${inputClass} mt-2`} value={note} onChange={(event) => setNote(event.target.value)} />
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="submit" className={btnPrimary} disabled={isLoading}>
          {isLoading ? copy.sending : copy.sampleSend}
        </button>
        <button type="button" className={btnSecondary} onClick={onDone}>
          {copy.cancel}
        </button>
      </div>
    </form>
  );
}

function SampleCard({ quotation, sample, copy, language, onStale }: Props & { sample: BuyerSample }) {
  const [step, { isLoading }] = useSampleStepMutation();
  const [feedback, setFeedback] = useState('');
  const [approved, setApproved] = useState<boolean | null>(null);
  const money = moneyFormat(language, quotation.currency ?? 'EUR');
  const feedbackId = useId();
  const lineName = (lineId: string) => quotation.items.find((item) => item.lineId === lineId)?.name ?? '';

  const run = async (input: { action: 'confirm' | 'feedback' | 'cancel'; feedback?: string; approved?: boolean }, done: string) => {
    try {
      await step({ id: quotation._id, sampleId: sample._id, ...input }).unwrap();
      toast.success(done);
    } catch (error) {
      toast.error(errorText(error, copy));
      if (isStale(error)) onStale();
    }
  };

  return (
    <article className="border border-line bg-white p-5" aria-label={`${copy.samplesTitle}, ${dateFormat(language).format(new Date(sample.requestedAt))}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={TONE[sample.status]}>{copy.sampleStatus[sample.status]}</Pill>
        <span className="ms-auto text-xs text-ink-muted">
          <time dateTime={sample.requestedAt}>{dateFormat(language).format(new Date(sample.requestedAt))}</time>
        </span>
      </div>
      <ul className="mt-3 text-sm">
        {sample.lines.map((line) => (
          <li key={line.lineId} className="flex justify-between gap-3 py-1">
            <span>{lineName(line.lineId)}</span>
            <span className="tabular-nums">{line.quantity.toLocaleString(localeOf(language))}</span>
          </li>
        ))}
      </ul>

      {(sample.free || sample.charge != null) && (
        <dl className="mt-3 grid gap-3 border-t border-line/70 pt-3 text-sm sm:grid-cols-2">
          <div>
            <dt className={labelClass}>{copy.sampleCharge}</dt>
            <dd className="mt-1 tabular-nums">{sample.free ? copy.sampleFree : money.format(sample.charge ?? 0)}</dd>
          </div>
          {!sample.free && sample.courierCost != null && (
            <div>
              <dt className={labelClass}>{copy.sampleCourier}</dt>
              <dd className="mt-1 tabular-nums">{money.format(sample.courierCost)}</dd>
            </div>
          )}
        </dl>
      )}
      {(sample.carrier || sample.trackingNumber) && (
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          {sample.carrier && (
            <div>
              <dt className={labelClass}>{copy.shippedWith}</dt>
              <dd className="mt-1">{sample.carrier}</dd>
            </div>
          )}
          {sample.trackingNumber && (
            <div>
              <dt className={labelClass}>{copy.tracking}</dt>
              <dd className="mt-1" dir="ltr">
                {sample.trackingNumber}
              </dd>
            </div>
          )}
        </dl>
      )}
      {sample.status === 'received' && sample.feedback && (
        <p className="mt-3 text-sm text-ink-muted">
          {copy.yourFeedback}: {sample.feedback}
        </p>
      )}

      {sample.status === 'quoted' && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className={btnPrimary} disabled={isLoading} onClick={() => void run({ action: 'confirm' }, copy.sampleConfirmed)}>
            {copy.sampleConfirm}
          </button>
          <button type="button" className={btnQuiet} disabled={isLoading} onClick={() => void run({ action: 'cancel' }, copy.sampleCancelled)}>
            {copy.sampleCancel}
          </button>
        </div>
      )}
      {(sample.status === 'requested' || sample.status === 'confirmed') && (
        <div className="mt-4">
          <button type="button" className={btnQuiet} disabled={isLoading} onClick={() => void run({ action: 'cancel' }, copy.sampleCancelled)}>
            {copy.sampleCancel}
          </button>
        </div>
      )}

      {sample.status === 'sent' && (
        <form
          className="mt-5 border-t border-line/70 pt-4"
          onSubmit={(event) => {
            event.preventDefault();
            void run({ action: 'feedback', feedback: feedback.trim() || undefined, approved: approved ?? undefined }, copy.feedbackSent);
          }}
        >
          <fieldset>
            <legend className="font-medium text-ink">{copy.feedbackTitle}</legend>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" name={`${feedbackId}-ok`} checked={approved === true} onChange={() => setApproved(true)} className="h-4 w-4 accent-forest" />
                {copy.feedbackApprove}
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name={`${feedbackId}-ok`} checked={approved === false} onChange={() => setApproved(false)} className="h-4 w-4 accent-forest" />
                {copy.feedbackReject}
              </label>
            </div>
          </fieldset>
          <label htmlFor={feedbackId} className={`${labelClass} mt-4`}>
            {copy.feedbackText}
          </label>
          <textarea id={feedbackId} rows={3} maxLength={2000} className={`${inputClass} mt-2`} value={feedback} onChange={(event) => setFeedback(event.target.value)} />
          <button type="submit" className={`${btnPrimary} mt-3`} disabled={isLoading || (approved === null && !feedback.trim())}>
            {copy.feedbackSend}
          </button>
        </form>
      )}
    </article>
  );
}
