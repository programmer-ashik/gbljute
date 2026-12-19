import { useState } from 'react';
import { toast } from 'react-toastify';
import { useQuotationSampleActionMutation } from '@/services/api';
import type { SampleActionInput } from '@/services/api/endpoints/commerceApi';
import { Badge, Button, EmptyState, type BadgeTone } from '@/components/ui';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { useReadOnly } from '@/components/auth/ReadOnly';
import { getErrorMessage } from '@/utils';
import type { Quotation, QuotationSample, SampleStatus } from '@/types';
import { SAMPLE_LABEL, dateTimeFormat, lineName } from './workflow';

const TONE: Record<SampleStatus, BadgeTone> = {
  requested: 'warning',
  quoted: 'info',
  confirmed: 'warning',
  sent: 'info',
  received: 'success',
  cancelled: 'neutral',
};

/** What the team does next on a sample request, step by step. */
const NEXT_STEP: Partial<Record<SampleStatus, string>> = {
  requested: 'Set the sample cost, or mark the samples free.',
  quoted: 'Waiting for the buyer to confirm the cost. You can still change it.',
  confirmed: 'Send the samples and add the tracking number.',
  sent: 'Waiting for the buyer’s feedback.',
};

export function SamplesPanel({ quotation }: { quotation: Quotation }) {
  const samples = [...(quotation.samples ?? [])].sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  if (!samples.length) {
    return (
      <EmptyState
        compact
        icon="package"
        title="No sample requests"
        description="Buyers can ask for samples from their account once they have a quote."
      />
    );
  }
  return (
    <div className="space-y-4">
      {samples.map((sample) => (
        <SampleCard key={sample._id} quotation={quotation} sample={sample} />
      ))}
    </div>
  );
}

function SampleCard({ quotation, sample }: { quotation: Quotation; sample: QuotationSample }) {
  const readOnly = useReadOnly();
  const [act, { isLoading }] = useQuotationSampleActionMutation();
  const [form, setForm] = useState<'quote' | 'send' | 'cancel' | null>(null);
  const [free, setFree] = useState(Boolean(sample.free));
  const [charge, setCharge] = useState(sample.charge != null ? String(sample.charge) : '');
  const [courier, setCourier] = useState(sample.courierCost != null ? String(sample.courierCost) : '');
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');
  const [reason, setReason] = useState('');
  const money = new Intl.NumberFormat('en-IE', { style: 'currency', currency: quotation.currency ?? 'EUR' });
  const id = sample._id;
  const canQuote = sample.status === 'requested' || sample.status === 'quoted';
  const canSend = sample.status === 'confirmed';
  const canCancel = sample.status === 'requested' || sample.status === 'quoted' || sample.status === 'confirmed';
  const chargeError = !free && (charge.trim() === '' || !(Number(charge) >= 0)) ? 'Enter the charge, 0 or more' : undefined;
  const courierError = !free && courier.trim() !== '' && !(Number(courier) >= 0) ? 'Enter 0 or more' : undefined;

  const run = async (input: SampleActionInput, done: string) => {
    try {
      await act({ id: quotation._id, sampleId: id, ...input }).unwrap();
      toast.success(done);
      setForm(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'The sample request could not be updated'));
    }
  };

  return (
    <article className="surface-card space-y-3 p-4" aria-label={`Sample request from ${dateTimeFormat.format(new Date(sample.requestedAt))}`}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium text-heading">Sample request</p>
        <Badge tone={TONE[sample.status]}>{SAMPLE_LABEL[sample.status]}</Badge>
        <span className="ml-auto text-xs text-muted-text">
          <time dateTime={sample.requestedAt}>{dateTimeFormat.format(new Date(sample.requestedAt))}</time>
        </span>
      </div>

      <ul className="divide-y divide-border-default rounded-lg border border-border-default text-sm">
        {sample.lines.map((line) => (
          <li key={line.lineId} className="flex justify-between gap-3 px-3 py-2">
            <span className="text-primaryText">{lineName(quotation, line.lineId)}</span>
            <span className="tabular-nums text-heading">{line.quantity.toLocaleString('en-GB')} pcs</span>
          </li>
        ))}
      </ul>
      {sample.note && (
        <p className="whitespace-pre-line text-sm text-secondary-text">
          <span className="text-xs text-muted-text">Buyer: </span>
          {sample.note}
        </p>
      )}

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        {(sample.free || sample.charge != null) && (
          <div>
            <dt className="text-xs text-muted-text">Sample charge</dt>
            <dd className="tabular-nums text-heading">{sample.free ? 'Free' : money.format(sample.charge ?? 0)}</dd>
          </div>
        )}
        {!sample.free && sample.courierCost != null && (
          <div>
            <dt className="text-xs text-muted-text">Courier</dt>
            <dd className="tabular-nums text-heading">{money.format(sample.courierCost)}</dd>
          </div>
        )}
        {(sample.carrier || sample.trackingNumber) && (
          <div>
            <dt className="text-xs text-muted-text">Shipped with</dt>
            <dd className="text-heading">{[sample.carrier, sample.trackingNumber].filter(Boolean).join(' · ')}</dd>
          </div>
        )}
      </dl>

      {sample.status === 'received' && (
        <p className="rounded-lg bg-surface-foreground px-3 py-2 text-sm text-heading">
          <span className="mb-0.5 block text-xs text-muted-text">
            Buyer’s feedback{sample.approved != null ? ` · ${sample.approved ? 'samples approved' : 'samples not approved'}` : ''}
          </span>
          <span className="whitespace-pre-line">{sample.feedback || 'No comment.'}</span>
        </p>
      )}
      {sample.status === 'cancelled' && sample.feedback && <p className="text-sm text-secondary-text">Reason: {sample.feedback}</p>}

      {!readOnly && NEXT_STEP[sample.status] && !form && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border-default pt-3">
          <p className="mr-auto text-sm text-secondary-text">{NEXT_STEP[sample.status]}</p>
          {canQuote && (
            <Button size="sm" variant={sample.status === 'requested' ? 'primary' : 'secondary'} icon="euro" onClick={() => setForm('quote')}>
              {sample.status === 'requested' ? 'Set cost' : 'Change cost'}
            </Button>
          )}
          {canSend && (
            <Button size="sm" icon="truck" onClick={() => setForm('send')}>
              Mark as sent
            </Button>
          )}
          {canCancel && (
            <Button size="sm" variant="ghost" className="text-error" onClick={() => setForm('cancel')}>
              Cancel request
            </Button>
          )}
        </div>
      )}

      {form === 'quote' && (
        <form
          noValidate
          className="space-y-3 rounded-lg bg-surface-foreground p-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (chargeError || courierError) return;
            void run(
              free
                ? { action: 'quote', free: true }
                : { action: 'quote', charge: Number(charge), courierCost: courier.trim() === '' ? null : Number(courier) },
              'Sample cost sent to the buyer',
            );
          }}
        >
          <label className="flex items-center gap-2 text-sm text-heading">
            <input type="checkbox" checked={free} onChange={(event) => setFree(event.target.checked)} className="h-4 w-4 accent-forest" />
            Samples are free of charge
          </label>
          {!free && (
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label={`Sample charge (${quotation.currency ?? 'EUR'})`} htmlFor={`charge-${id}`} required error={chargeError}>
                <FormInput id={`charge-${id}`} type="number" inputMode="decimal" min={0} step="0.01" value={charge} onChange={(event) => setCharge(event.target.value)} />
              </FormField>
              <FormField label={`Courier cost (${quotation.currency ?? 'EUR'})`} htmlFor={`courier-${id}`} hint="Optional." error={courierError}>
                <FormInput id={`courier-${id}`} type="number" inputMode="decimal" min={0} step="0.01" value={courier} onChange={(event) => setCourier(event.target.value)} />
              </FormField>
            </div>
          )}
          <FormActions onCancel={() => setForm(null)} loading={isLoading} label="Send to buyer" disabled={Boolean(chargeError || courierError)} />
        </form>
      )}

      {form === 'send' && (
        <form
          className="space-y-3 rounded-lg bg-surface-foreground p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run({ action: 'send', carrier: carrier.trim() || undefined, trackingNumber: tracking.trim() || undefined }, 'Samples marked as sent');
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Carrier" htmlFor={`carrier-${id}`}>
              <FormInput id={`carrier-${id}`} maxLength={100} value={carrier} onChange={(event) => setCarrier(event.target.value)} />
            </FormField>
            <FormField label="Tracking number" htmlFor={`tracking-${id}`}>
              <FormInput id={`tracking-${id}`} maxLength={100} value={tracking} onChange={(event) => setTracking(event.target.value)} />
            </FormField>
          </div>
          <FormActions onCancel={() => setForm(null)} loading={isLoading} label="Mark as sent" />
        </form>
      )}

      {form === 'cancel' && (
        <form
          className="space-y-3 rounded-lg bg-surface-foreground p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run({ action: 'cancel', reason: reason.trim() || undefined }, 'Sample request cancelled');
          }}
        >
          <FormField label="Reason" htmlFor={`reason-${id}`} hint="Optional. Saved with the request.">
            <FormTextarea id={`reason-${id}`} rows={2} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} />
          </FormField>
          <FormActions onCancel={() => setForm(null)} loading={isLoading} label="Cancel request" danger />
        </form>
      )}
    </article>
  );
}

function FormActions({ onCancel, loading, label, disabled, danger }: { onCancel: () => void; loading: boolean; label: string; disabled?: boolean; danger?: boolean }) {
  return (
    <div className="flex justify-end gap-2">
      <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
        Back
      </Button>
      <Button type="submit" size="sm" variant={danger ? 'danger' : 'primary'} loading={loading} loadingText="Saving…" disabled={disabled}>
        {label}
      </Button>
    </div>
  );
}
