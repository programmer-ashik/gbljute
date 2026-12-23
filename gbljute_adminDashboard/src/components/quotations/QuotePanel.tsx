import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useSendQuoteMutation, useSetQuotationLinePriceMutation } from '@/services/api';
import { Alert, Badge, Button, type BadgeTone } from '@/components/ui';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { useReadOnly } from '@/components/auth/ReadOnly';
import { getErrorMessage } from '@/utils';
import type { Quotation, QuotationItem, QuoteVersion } from '@/types';
import { canSendQuote, dateFormat, dateTimeFormat, isLocked, latestVersion, lineName } from './workflow';

interface Row {
  price: string;
  qty: string;
}

const rowsFrom = (quotation: Quotation): Record<string, Row> =>
  Object.fromEntries(
    quotation.items
      .filter((item) => item.lineId)
      .map((item) => [
        item.lineId!,
        { price: item.priceSource === 'on-request' || !(item.unitPrice > 0) ? '' : item.unitPrice.toFixed(2), qty: String(item.quantity) },
      ]),
  );

const toDateInput = (date: Date) => date.toISOString().slice(0, 10);

/** Send a quote (a new version) and see every round of the negotiation. */
export function QuotePanel({ quotation }: { quotation: Quotation }) {
  const readOnly = useReadOnly();
  const money = useMemo(() => new Intl.NumberFormat('en-IE', { style: 'currency', currency: quotation.currency ?? 'EUR' }), [quotation.currency]);
  const versions = [...(quotation.versions ?? [])].sort((a, b) => b.number - a.number);
  const latest = latestVersion(quotation);
  const open = canSendQuote(quotation.status) && !readOnly;

  return (
    <div className="space-y-6">
      {isLocked(quotation.status) && (
        <Alert tone="success" title={`Version ${quotation.acceptedVersion ?? latest?.number ?? ''} accepted`}>
          {quotation.acceptedAt && <>Accepted on {dateFormat.format(new Date(quotation.acceptedAt))}. </>}
          Prices are locked. Send the proforma invoice to the buyer yourself, then mark the quotation as an order.
        </Alert>
      )}
      {latest?.by === 'buyer' && latest.status === 'open' && (
        <Alert tone="warning" title="The buyer sent a counter-offer">
          Look at version {latest.number} below, then send a new quote.
        </Alert>
      )}
      {open && <QuoteForm quotation={quotation} money={money} />}
      {!open && !isLocked(quotation.status) && !readOnly && (
        <p className="text-sm text-secondary-text">
          A quote cannot be sent while the quotation is {quotation.status}. {quotation.status === 'declined' ? 'Reopen it first.' : ''}
        </p>
      )}

      <section aria-labelledby="versions-heading" className="space-y-3">
        <h3 id="versions-heading" className="text-sm font-semibold text-heading">
          Versions <span className="font-normal text-muted-text">({versions.length})</span>
        </h3>
        {versions.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border-strong px-4 py-6 text-center text-sm text-muted-text">
            No quote sent yet. Every quote and counter-offer is kept here as a version.
          </p>
        ) : (
          versions.map((version, index) => (
            <VersionCard key={version.number} quotation={quotation} version={version} money={money} defaultOpen={index === 0} />
          ))
        )}
      </section>
    </div>
  );
}

function QuoteForm({ quotation, money }: { quotation: Quotation; money: Intl.NumberFormat }) {
  const [sendQuote, { isLoading: sending }] = useSendQuoteMutation();
  const [setLinePrice, { isLoading: saving }] = useSetQuotationLinePriceMutation();
  const [rows, setRows] = useState<Record<string, Row>>(() => rowsFrom(quotation));
  const [validUntil, setValidUntil] = useState('');
  const [terms, setTerms] = useState({ payment: '', leadTime: '', other: '' });
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const [tried, setTried] = useState(false);
  const latest = latestVersion(quotation);
  const counter = latest?.by === 'buyer' ? latest : undefined;
  const tomorrow = toDateInput(new Date(Date.now() + 24 * 60 * 60 * 1000));
  const lines = quotation.items.filter((item) => item.lineId);

  const parsed = lines.map((item) => {
    const row = rows[item.lineId!] ?? { price: '', qty: String(item.quantity) };
    const price = row.price.trim() === '' ? NaN : Number(row.price);
    const qty = Number(row.qty);
    return {
      item,
      row,
      price,
      qty,
      priceError: !(price > 0) ? 'Enter a price above 0' : undefined,
      qtyError: !(Number.isInteger(qty) && qty >= 1) ? 'Whole number, 1 or more' : undefined,
    };
  });
  const invalid = parsed.some((line) => line.priceError || line.qtyError);
  const subtotal = parsed.reduce((sum, line) => sum + (line.price > 0 && line.qty > 0 ? line.price * line.qty : 0), 0);
  const priceChanged = (line: (typeof parsed)[number]) =>
    line.price > 0 && (line.item.priceSource === 'on-request' || Math.abs(line.price - line.item.unitPrice) >= 0.005);
  const qtyChanged = (line: (typeof parsed)[number]) => line.qty !== line.item.quantity;
  const changedPrices = parsed.filter((line) => priceChanged(line) && !line.priceError);

  const set = (lineId: string, patch: Partial<Row>) =>
    setRows((current) => ({ ...current, [lineId]: { ...(current[lineId] ?? { price: '', qty: '' }), ...patch } }));

  const savePrices = async () => {
    try {
      for (const line of changedPrices) {
        await setLinePrice({
          id: quotation._id,
          index: quotation.items.indexOf(line.item),
          lineId: line.item.lineId,
          unitPrice: line.price,
        }).unwrap();
      }
      toast.success('Prices saved. The buyer does not see them until you send the quote.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'The prices could not be saved'));
    }
  };

  const submit = async () => {
    setTried(true);
    if (invalid) {
      toast.error('Every line needs a price and a quantity');
      return;
    }
    try {
      const result = await sendQuote({
        id: quotation._id,
        lines: parsed
          .filter((line) => priceChanged(line) || qtyChanged(line))
          .map((line) => ({
            lineId: line.item.lineId!,
            unitPrice: priceChanged(line) ? line.price : undefined,
            quantity: qtyChanged(line) ? line.qty : undefined,
          })),
        validUntil: validUntil ? new Date(`${validUntil}T23:59:59`).toISOString() : undefined,
        terms: terms.payment || terms.leadTime || terms.other ? terms : undefined,
        note: note.trim() || undefined,
        message: message.trim() || undefined,
      }).unwrap();
      const { quotation: updated, version, emailed } = result.data;
      if (emailed) toast.success(`Version ${version} sent to ${updated.client.email}`);
      else toast.warning(`Version ${version} saved, but the email could not be sent. Check the email settings, or send the PDF yourself.`);
      setRows(rowsFrom(updated));
      setNote('');
      setMessage('');
      setTried(false);
    } catch (error) {
      toast.error(getErrorMessage(error, 'The quote could not be sent'));
    }
  };

  return (
    <form
      className="surface-card space-y-5 p-4"
      aria-labelledby="quote-form-heading"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div>
        <h3 id="quote-form-heading" className="text-sm font-semibold text-heading">
          Send quote · version {(latest?.number ?? 0) + 1}
        </h3>
        <p className="mt-0.5 text-sm text-secondary-text">
          The buyer gets the PDF by email and can accept it or send a counter-offer from their account.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border-default">
        <table className="table-base">
          <thead>
            <tr>
              <th scope="col">Line</th>
              <th scope="col" className="text-right">Buyer’s target</th>
              <th scope="col" className="text-right">Quantity</th>
              <th scope="col" className="text-right">Your unit price</th>
              <th scope="col" className="text-right">Line total</th>
            </tr>
          </thead>
          <tbody>
            {parsed.map((line) => {
              const id = line.item.lineId!;
              const target = targetFor(line.item, counter);
              const counterQty = counter?.lines.find((entry) => entry.lineId === id)?.quantity;
              return (
                <tr key={id}>
                  <td className="min-w-44">
                    <p className="font-medium text-heading">{line.item.name}</p>
                    <p className="text-xs text-muted-text">
                      {line.item.systemEstimate != null
                        ? `System estimate ${money.format(line.item.systemEstimate)}`
                        : line.item.priceSource === 'on-request'
                          ? 'No price rule: price on request'
                          : `List ${money.format(line.item.unitPrice)}`}
                    </p>
                  </td>
                  <td className="whitespace-nowrap text-right tabular-nums text-secondary-text">
                    {target != null ? money.format(target) : '–'}
                  </td>
                  <td className="text-right align-top">
                    <FormInput
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      aria-label={`Quantity of ${line.item.name}`}
                      aria-invalid={(tried && Boolean(line.qtyError)) || undefined}
                      className="ml-auto w-24 text-right"
                      value={line.row.qty}
                      onChange={(event) => set(id, { qty: event.target.value })}
                    />
                    {counterQty != null && counterQty !== line.item.quantity && (
                      <p className="mt-1 text-[11px] text-muted-text">Buyer asks {counterQty.toLocaleString('en-GB')}</p>
                    )}
                    {tried && line.qtyError && <p className="mt-1 text-[11px] text-error">{line.qtyError}</p>}
                  </td>
                  <td className="text-right align-top">
                    <FormInput
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      placeholder="0.00"
                      aria-label={`Unit price of ${line.item.name}`}
                      aria-invalid={(tried && Boolean(line.priceError)) || undefined}
                      className="ml-auto w-28 text-right"
                      value={line.row.price}
                      onChange={(event) => set(id, { price: event.target.value })}
                    />
                    {tried && line.priceError && <p className="mt-1 text-[11px] text-error">{line.priceError}</p>}
                  </td>
                  <td className="whitespace-nowrap text-right font-medium tabular-nums text-heading">
                    {line.price > 0 && line.qty > 0 ? money.format(line.price * line.qty) : '–'}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="border-t border-border-default px-4 py-3 text-right text-sm text-secondary-text">
                Lines subtotal
              </td>
              <td className="border-t border-border-default px-4 py-3 text-right font-semibold tabular-nums text-heading">
                {money.format(subtotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="-mt-3 text-xs text-muted-text">Cartons, volume and port charges are recalculated from the new quantities when you send.</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Valid until" htmlFor="quote-valid" hint="Leave empty to use the validity in quotation settings.">
          <FormInput id="quote-valid" type="date" min={tomorrow} value={validUntil} onChange={(event) => setValidUntil(event.target.value)} />
        </FormField>
        <FormField label="Lead time" htmlFor="quote-lead">
          <FormInput
            id="quote-lead"
            maxLength={200}
            placeholder="For example, 45 days after design approval"
            value={terms.leadTime}
            onChange={(event) => setTerms({ ...terms, leadTime: event.target.value })}
          />
        </FormField>
        <FormField label="Payment terms" htmlFor="quote-payment">
          <FormInput
            id="quote-payment"
            maxLength={500}
            value={terms.payment}
            onChange={(event) => setTerms({ ...terms, payment: event.target.value })}
          />
        </FormField>
        <FormField label="Other terms" htmlFor="quote-other">
          <FormInput id="quote-other" maxLength={1000} value={terms.other} onChange={(event) => setTerms({ ...terms, other: event.target.value })} />
        </FormField>
      </div>
      <FormField label="Note with this version" htmlFor="quote-note" hint="Shown to the buyer in their account, for example what changed since the last version.">
        <FormTextarea id="quote-note" rows={2} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />
      </FormField>
      <FormField label="Email message" htmlFor="quote-message" hint="Optional. Added above the standard email text.">
        <FormTextarea id="quote-message" rows={3} maxLength={4000} value={message} onChange={(event) => setMessage(event.target.value)} />
      </FormField>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-default pt-4">
        <Button
          type="button"
          variant="ghost"
          disabled={changedPrices.length === 0 || sending}
          loading={saving}
          loadingText="Saving…"
          onClick={() => void savePrices()}
        >
          Save prices only
        </Button>
        <Button type="submit" icon="mail" loading={sending} loadingText="Sending…" disabled={saving}>
          Send version {(latest?.number ?? 0) + 1}
        </Button>
      </div>
    </form>
  );
}

const targetFor = (item: QuotationItem, counter?: QuoteVersion) => {
  const fromCounter = counter?.lines.find((line) => line.lineId === item.lineId)?.targetPrice;
  return fromCounter ?? item.customSpec?.proposalPrice ?? null;
};

const VERSION_STATUS: Record<QuoteVersion['status'], { label: string; tone: BadgeTone }> = {
  open: { label: 'Open', tone: 'info' },
  countered: { label: 'Countered', tone: 'warning' },
  superseded: { label: 'Replaced', tone: 'neutral' },
  accepted: { label: 'Accepted', tone: 'success' },
};

function VersionCard({
  quotation,
  version,
  money,
  defaultOpen,
}: {
  quotation: Quotation;
  version: QuoteVersion;
  money: Intl.NumberFormat;
  defaultOpen: boolean;
}) {
  const status = VERSION_STATUS[version.status];
  const fromStaff = version.by === 'staff';
  const terms = [
    version.terms?.leadTime && ['Lead time', version.terms.leadTime],
    version.terms?.payment && ['Payment', version.terms.payment],
    version.terms?.other && ['Other', version.terms.other],
  ].filter(Boolean) as Array<[string, string]>;

  return (
    <details open={defaultOpen} className="surface-card group">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="font-medium text-heading">Version {version.number}</span>
        <span className="text-sm text-secondary-text">{fromStaff ? 'Quote from you' : 'Counter-offer from the buyer'}</span>
        <Badge tone={status.tone}>{status.label}</Badge>
        <span className="ml-auto text-xs text-muted-text">
          <time dateTime={version.createdAt}>{dateTimeFormat.format(new Date(version.createdAt))}</time>
        </span>
      </summary>
      <div className="space-y-3 border-t border-border-default px-4 py-3">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th scope="col">Line</th>
                <th scope="col" className="text-right">Quantity</th>
                <th scope="col" className="text-right">{fromStaff ? 'Unit price' : 'Target price'}</th>
              </tr>
            </thead>
            <tbody>
              {version.lines.map((line) => {
                const price = fromStaff ? line.unitPrice : line.targetPrice;
                return (
                  <tr key={line.lineId}>
                    <td>{lineName(quotation, line.lineId)}</td>
                    <td className="text-right tabular-nums">{line.quantity.toLocaleString('en-GB')}</td>
                    <td className="text-right tabular-nums">{price != null ? money.format(price) : '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {fromStaff && version.total != null && (
            <div>
              <dt className="text-xs text-muted-text">Total</dt>
              <dd className="font-medium tabular-nums text-heading">{money.format(version.total)}</dd>
            </div>
          )}
          {fromStaff && version.validUntil && (
            <div>
              <dt className="text-xs text-muted-text">Valid until</dt>
              <dd className="text-heading">{dateFormat.format(new Date(version.validUntil))}</dd>
            </div>
          )}
          {terms.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-text">{label}</dt>
              <dd className="whitespace-pre-line text-heading">{value}</dd>
            </div>
          ))}
        </dl>
        {version.note && (
          <p className="whitespace-pre-line rounded-lg bg-surface-foreground px-3 py-2 text-sm text-primaryText">
            <span className="mb-0.5 block text-xs text-muted-text">{fromStaff ? 'Your note' : 'Buyer’s note'}</span>
            {version.note}
          </p>
        )}
      </div>
    </details>
  );
}
