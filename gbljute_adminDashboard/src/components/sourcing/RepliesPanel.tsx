import { useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useDeletePriceRequestReplyMutation,
  useGetPriceRequestRepliesQuery,
  useManualPriceRequestReplyMutation,
  usePreviewPriceRequestReplyMutation,
  useUploadPriceRequestReplyMutation,
} from '@/services/api';
import { FormInput } from '@/components/forms/FormInput';
import { Alert, Badge, Button, Card, CardBody, CardHeader, IconButton, Modal, SkeletonText, useConfirm } from '@/components/ui';
import { EditOnly } from '@/components/auth/ReadOnly';
import { getErrorMessage } from '@/utils';
import { downloadAdminFile } from './downloadPriceRequestExcel';
import { cartonText, dateTime, latestReplies, priceAt, qty, usd } from './replyFormat';
import type { ManualReplyLine, PriceRequest, PriceRequestReply, ReplyLineValues, ReplyPreview } from '@/types';

type Supplier = PriceRequest['suppliers'][number];

/** Factory replies: upload a filled Excel (with a preview first) or type a reply; every save is a new round. */
export function RepliesPanel({ request }: { request: PriceRequest }) {
  const { data, isLoading, isError, refetch } = useGetPriceRequestRepliesQuery(request._id);
  const replies = useMemo(() => data?.data ?? [], [data]);
  const latest = useMemo(() => latestReplies(replies), [replies]);
  const [manualFor, setManualFor] = useState<Supplier | null>(null);
  const [preview, setPreview] = useState<{ supplier: Supplier; file: File; result: ReplyPreview } | null>(null);

  if (isLoading) return <Card><CardBody><SkeletonText lines={4} /></CardBody></Card>;
  if (isError) {
    return (
      <Alert tone="danger" title="Could not load the replies" action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}>
        Check your connection and try again.
      </Alert>
    );
  }
  if (!request.suppliers.length) {
    return <Alert tone="info" title="No factories on this request">Add factories on the Details tab first.</Alert>;
  }

  return (
    <div className="space-y-4">
      {request.suppliers.map((supplier) => (
        <SupplierReplies
          key={supplier.supplier}
          request={request}
          supplier={supplier}
          rounds={replies.filter((r) => r.supplier === supplier.supplier)}
          onPreview={(file, result) => setPreview({ supplier, file, result })}
          onManual={() => setManualFor(supplier)}
        />
      ))}
      {preview && (
        <PreviewModal request={request} {...preview} onClose={() => setPreview(null)} />
      )}
      {manualFor && (
        <ManualReplyModal
          request={request}
          supplier={manualFor}
          start={latest.get(manualFor.supplier)}
          onClose={() => setManualFor(null)}
        />
      )}
    </div>
  );
}

function SupplierReplies({ request, supplier, rounds, onPreview, onManual }: {
  request: PriceRequest;
  supplier: Supplier;
  rounds: PriceRequestReply[];
  onPreview: (file: File, result: ReplyPreview) => void;
  onManual: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [previewReply, { isLoading: reading }] = usePreviewPriceRequestReplyMutation();
  const [deleteReply] = useDeletePriceRequestReplyMutation();
  const confirm = useConfirm();
  const [open, setOpen] = useState<string | null>(null);

  const pick = async (file?: File) => {
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name)) {
      toast.error('Choose the .xlsx file the factory sent back');
      return;
    }
    try {
      const result = await previewReply({ id: request._id, supplierId: supplier.supplier, file }).unwrap();
      onPreview(file, result.data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not read the file'));
    } finally {
      if (input.current) input.current.value = '';
    }
  };

  const remove = async (reply: PriceRequestReply) => {
    const ok = await confirm({
      title: `Delete round ${reply.round} from ${supplier.name}?`,
      message: 'Use this for an upload made by mistake. Costs you already saved from it stay.',
      confirmLabel: 'Delete round',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteReply({ id: request._id, replyId: reply._id }).unwrap();
      toast.success('Round deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete the round'));
    }
  };

  const sorted = [...rounds].sort((a, b) => b.round - a.round);
  return (
    <Card>
      <CardHeader
        title={supplier.name}
        description={sorted.length ? `${sorted.length} round${sorted.length === 1 ? '' : 's'} · latest counts in Compare` : 'No reply yet'}
        actions={
          <EditOnly>
            <div className="flex flex-wrap gap-2">
              <input ref={input} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => void pick(e.target.files?.[0])} />
              <Button size="sm" icon="upload" loading={reading} loadingText="Reading…" onClick={() => input.current?.click()}>Upload reply</Button>
              <Button size="sm" variant="secondary" icon="pencil" onClick={onManual}>Enter by hand</Button>
            </div>
          </EditOnly>
        }
      />
      {sorted.length > 0 && (
        <ul className="divide-y divide-border-default">
          {sorted.map((reply, index) => (
            <li key={reply._id} className="px-5 py-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="font-medium text-heading">Round {reply.round}</span>
                {index === 0 && <Badge tone="brand">Latest</Badge>}
                <span className="text-secondary-text">{dateTime(reply.createdAt)}</span>
                <span className="text-secondary-text">{reply.source === 'excel' ? `Excel${reply.fileName ? ` · ${reply.fileName}` : ''}` : 'Entered by hand'}</span>
                <span className="text-secondary-text">{reply.lines.filter((l) => l.prices.length).length} of {request.lines.length} lines priced</span>
                {reply.warnings.length > 0 && (
                  <button type="button" className="text-warning underline-offset-2 hover:underline" onClick={() => setOpen(open === reply._id ? null : reply._id)}>
                    {reply.warnings.length} note{reply.warnings.length === 1 ? '' : 's'}
                  </button>
                )}
                <span className="ml-auto inline-flex gap-1">
                  {reply.source === 'excel' && (
                    <IconButton
                      icon="download"
                      variant="ghost"
                      size="sm"
                      label={`Download the file of round ${reply.round}`}
                      onClick={() => void downloadAdminFile(`/price-requests/${request._id}/replies/${reply._id}/file`, reply.fileName || 'reply.xlsx').catch((e: Error) => toast.error(e.message))}
                    />
                  )}
                  <EditOnly>
                    <IconButton icon="trash" variant="ghost" size="sm" label={`Delete round ${reply.round}`} onClick={() => void remove(reply)} />
                  </EditOnly>
                </span>
              </div>
              {open === reply._id && (
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-secondary-text">
                  {reply.warnings.map((warning) => <li key={warning}>{warning}</li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function PreviewModal({ request, supplier, file, result, onClose }: {
  request: PriceRequest;
  supplier: Supplier;
  file: File;
  result: ReplyPreview;
  onClose: () => void;
}) {
  const [upload, { isLoading }] = useUploadPriceRequestReplyMutation();
  const byLine = new Map(result.lines.map((line) => [line.lineId, line]));

  const save = async () => {
    try {
      const saved = await upload({ id: request._id, supplierId: supplier.supplier, file }).unwrap();
      toast.success(`${supplier.name}: round ${saved.data.round} saved`);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save the reply'));
    }
  };

  return (
    <Modal
      open
      size="xl"
      title={`Check ${supplier.name}'s reply`}
      description={`${file.name} · ${result.total - result.missing} of ${result.total} lines answered. Nothing is saved until you press Save.`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>Cancel</Button>
          <Button onClick={() => void save()} loading={isLoading} loadingText="Saving…">Save reply</Button>
        </>
      }
    >
      <div className="space-y-4">
        {result.warnings.length > 0 ? (
          <Alert tone="warning" title="Please check">
            <ul className="list-disc space-y-0.5 pl-5">
              {result.warnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          </Alert>
        ) : (
          <Alert tone="success" title="Looks complete">Every line has prices for all quantities.</Alert>
        )}
        <ReplyTable request={request} values={(lineId) => byLine.get(lineId)} />
      </div>
    </Modal>
  );
}

/** The request's lines with one factory's answers. */
function ReplyTable({ request, values }: { request: PriceRequest; values: (lineId: string) => ReplyLineValues | undefined }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border-default">
      <table className="w-full text-sm">
        <thead className="bg-surface-foreground text-left text-xs text-secondary-text">
          <tr>
            <th className="px-3 py-2 font-medium">Line</th>
            {request.tiers.map((tier) => <th key={tier} className="px-3 py-2 text-right font-medium">@ {qty(tier)}</th>)}
            <th className="px-3 py-2 text-right font-medium">MOQ</th>
            <th className="px-3 py-2 text-right font-medium">Lead time</th>
            <th className="px-3 py-2 font-medium">Carton</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-default">
          {request.lines.map((line, index) => {
            const v = values(line._id);
            return (
              <tr key={line._id} className={v?.prices.length ? undefined : 'text-muted-text'}>
                <td className="px-3 py-2">
                  <span className="tabular-nums text-muted-text">{index + 1}.</span> {line.refCode}
                  <span className="block max-w-[16rem] truncate text-xs text-muted-text">{line.name}</span>
                </td>
                {request.tiers.map((tier) => <td key={tier} className="px-3 py-2 text-right tabular-nums">{usd(priceAt(v, tier))}</td>)}
                <td className="px-3 py-2 text-right tabular-nums">{v?.moq !== undefined ? qty(v.moq) : '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">{v?.leadTimeDays !== undefined ? `${v.leadTimeDays} d` : '—'}</td>
                <td className="px-3 py-2 text-xs text-secondary-text">{cartonText(v) || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type FieldKey = Exclude<keyof ReplyLineValues, 'prices' | 'validUntil' | 'remarks'>;
const NUMBER_FIELDS: Array<{ key: FieldKey; label: string; whole?: boolean }> = [
  { key: 'moq', label: 'MOQ (pcs)', whole: true },
  { key: 'leadTimeDays', label: 'Lead time (days)', whole: true },
  { key: 'samplePrice', label: 'Sample price (USD)' },
  { key: 'sampleDays', label: 'Sample time (days)', whole: true },
  { key: 'pcsPerCarton', label: 'Pcs per carton', whole: true },
  { key: 'cartonLengthCm', label: 'Carton L (cm)' },
  { key: 'cartonWidthCm', label: 'Carton W (cm)' },
  { key: 'cartonHeightCm', label: 'Carton H (cm)' },
  { key: 'cartonGrossKg', label: 'Carton kg' },
  { key: 'monthlyCapacity', label: 'Monthly capacity', whole: true },
];

type ManualDraft = Record<string, { prices: Record<number, string>; fields: Partial<Record<FieldKey, string>>; validUntil: string; remarks: string }>;

const numberError = (text: string, whole?: boolean) => {
  if (!text.trim()) return false;
  const n = Number(text.replace(',', '.'));
  return !Number.isFinite(n) || n < 0 || (whole && !Number.isInteger(n));
};

function ManualReplyModal({ request, supplier, start, onClose }: {
  request: PriceRequest;
  supplier: Supplier;
  start?: PriceRequestReply;
  onClose: () => void;
}) {
  const [save, { isLoading }] = useManualPriceRequestReplyMutation();
  const [draft, setDraft] = useState<ManualDraft>(() => Object.fromEntries(request.lines.map((line) => {
    const v = start?.lines.find((l) => l.line === line._id);
    return [line._id, {
      prices: Object.fromEntries(request.tiers.map((tier) => [tier, priceAt(v, tier)?.toString() ?? ''])),
      fields: Object.fromEntries(NUMBER_FIELDS.map((f) => [f.key, v?.[f.key]?.toString() ?? ''])),
      validUntil: v?.validUntil ? v.validUntil.slice(0, 10) : '',
      remarks: v?.remarks ?? '',
    }];
  })));
  const [submitted, setSubmitted] = useState(false);
  const setLine = (id: string, patch: Partial<ManualDraft[string]>) => setDraft((d) => ({ ...d, [id]: { ...d[id]!, ...patch } }));

  const invalid = Object.values(draft).some((line) =>
    Object.values(line.prices).some((p) => numberError(p) || (p.trim() !== '' && Number(p.replace(',', '.')) === 0)) ||
    NUMBER_FIELDS.some((f) => numberError(line.fields[f.key] ?? '', f.whole)));

  const submit = async () => {
    setSubmitted(true);
    if (invalid) return;
    const lines: ManualReplyLine[] = [];
    for (const line of request.lines) {
      const d = draft[line._id]!;
      const prices = request.tiers.flatMap((tier) => (d.prices[tier]?.trim() ? [{ qty: tier, price: Number(d.prices[tier]!.replace(',', '.')) }] : []));
      const fields = Object.fromEntries(NUMBER_FIELDS.flatMap((f) => (d.fields[f.key]?.trim() ? [[f.key, Number(d.fields[f.key]!.replace(',', '.'))]] : [])));
      if (!prices.length && !Object.keys(fields).length && !d.remarks.trim() && !d.validUntil) continue;
      lines.push({ lineId: line._id, prices, ...fields, validUntil: d.validUntil || null, remarks: d.remarks.trim() || undefined });
    }
    if (!lines.length) {
      toast.error('Enter at least one price or detail');
      return;
    }
    try {
      const saved = await save({ id: request._id, supplierId: supplier.supplier, lines }).unwrap();
      toast.success(`${supplier.name}: round ${saved.data.round} saved`);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save the reply'));
    }
  };

  return (
    <Modal
      open
      size="xl"
      title={`Enter ${supplier.name}'s reply`}
      description={`Prices in USD, FOB ${request.portName || 'port'}, per piece (per set for sets).${start ? ` Filled in from round ${start.round}; change what is new.` : ''} Leave empty what the factory did not give.`}
      onClose={onClose}
      closeOnBackdrop={false}
      footer={
        <>
          {submitted && invalid && <span className="mr-auto text-sm text-error" role="alert">Numbers only, 0 or more (prices above 0)</span>}
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>Cancel</Button>
          <Button onClick={() => void submit()} loading={isLoading} loadingText="Saving…">Save as new round</Button>
        </>
      }
    >
      <ol className="space-y-4">
        {request.lines.map((line, index) => {
          const d = draft[line._id]!;
          return (
            <li key={line._id} className="rounded-lg border border-border-default p-3">
              <p className="text-sm font-medium text-heading">
                <span className="tabular-nums text-muted-text">{index + 1}.</span> {line.name}
                <span className="ml-2 font-mono text-xs font-normal text-muted-text">{line.refCode}</span>
              </p>
              <p className="text-xs text-muted-text">{[line.sizeText, line.colour, line.setText].filter(Boolean).join(' · ')}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                {request.tiers.map((tier) => (
                  <label key={tier} className="text-xs text-secondary-text">
                    Price @ {qty(tier)} (USD)
                    <FormInput
                      inputMode="decimal"
                      className={`mt-1 tabular-nums ${submitted && numberError(d.prices[tier] ?? '') ? 'border-error' : ''}`}
                      value={d.prices[tier] ?? ''}
                      onChange={(e) => setLine(line._id, { prices: { ...d.prices, [tier]: e.target.value } })}
                    />
                  </label>
                ))}
                {NUMBER_FIELDS.map((field) => (
                  <label key={field.key} className="text-xs text-secondary-text">
                    {field.label}
                    <FormInput
                      inputMode={field.whole ? 'numeric' : 'decimal'}
                      className={`mt-1 tabular-nums ${submitted && numberError(d.fields[field.key] ?? '', field.whole) ? 'border-error' : ''}`}
                      value={d.fields[field.key] ?? ''}
                      onChange={(e) => setLine(line._id, { fields: { ...d.fields, [field.key]: e.target.value } })}
                    />
                  </label>
                ))}
                <label className="text-xs text-secondary-text">
                  Valid until
                  <FormInput type="date" className="mt-1" value={d.validUntil} onChange={(e) => setLine(line._id, { validUntil: e.target.value })} />
                </label>
                <label className="col-span-2 text-xs text-secondary-text sm:col-span-3">
                  Remarks
                  <FormInput className="mt-1" value={d.remarks} maxLength={1000} onChange={(e) => setLine(line._id, { remarks: e.target.value })} />
                </label>
              </div>
            </li>
          );
        })}
      </ol>
    </Modal>
  );
}
