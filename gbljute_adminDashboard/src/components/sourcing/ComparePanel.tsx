import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useGetPriceRequestRepliesQuery, useSavePriceRequestChoicesMutation } from '@/services/api';
import { Alert, Badge, Button, Card, CardBody, CardHeader, SkeletonText, useConfirm } from '@/components/ui';
import { EditOnly, useReadOnly } from '@/components/auth/ReadOnly';
import { getErrorMessage } from '@/utils';
import { cartonText, hasCarton, isExpired, latestReplies, priceAt, qty, shortDate, usd } from './replyFormat';
import type { PriceRequest, ReplyLineValues, SaveChoicesResult } from '@/types';

/**
 * Lines × factories at one quantity tier, using each factory's latest round.
 * Choose a factory per line, then save the chosen prices as purchase costs.
 */
export function ComparePanel({ request }: { request: PriceRequest }) {
  const readOnly = useReadOnly();
  const confirm = useConfirm();
  const { data, isLoading, isError, refetch } = useGetPriceRequestRepliesQuery(request._id);
  const [saveChoices, { isLoading: saving }] = useSavePriceRequestChoicesMutation();
  const [tier, setTier] = useState(request.tiers[0] ?? 500);
  const [choice, setChoice] = useState<Record<string, string>>(() =>
    Object.fromEntries(request.lines.flatMap((line) => (line.chosenSupplier ? [[line._id, line.chosenSupplier]] : []))));
  const [useCarton, setUseCarton] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<SaveChoicesResult | null>(null);

  const latest = useMemo(() => latestReplies(data?.data ?? []), [data]);
  const columns = request.suppliers.filter((s) => latest.has(s.supplier));
  const valueOf = (lineId: string, supplierId: string): ReplyLineValues | undefined =>
    latest.get(supplierId)?.lines.find((l) => l.line === lineId);

  if (isLoading) return <Card><CardBody><SkeletonText lines={5} /></CardBody></Card>;
  if (isError) {
    return (
      <Alert tone="danger" title="Could not load the replies" action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}>
        Check your connection and try again.
      </Alert>
    );
  }
  if (!columns.length) {
    return <Alert tone="info" title="No replies yet">Upload or enter at least one factory's reply on the Replies tab.</Alert>;
  }

  const cheapest = (lineId: string, at: number) => {
    let best: { supplier: string; price: number } | null = null;
    for (const s of columns) {
      const price = priceAt(valueOf(lineId, s.supplier), at);
      if (price !== undefined && (!best || price < best.price)) best = { supplier: s.supplier, price };
    }
    return best;
  };

  const chooseCheapest = () => {
    const next: Record<string, string> = { ...choice };
    let missing = 0;
    for (const line of request.lines) {
      const best = cheapest(line._id, tier);
      if (best) next[line._id] = best.supplier;
      else missing += 1;
    }
    setChoice(next);
    if (missing) toast.info(`${missing} line${missing === 1 ? ' has' : 's have'} no price at ${qty(tier)} pcs; choose those by hand.`);
  };

  // Only choices that differ from what is already saved, or carton requests.
  const pending = request.lines.filter((line) => choice[line._id] && (choice[line._id] !== line.chosenSupplier || useCarton[line._id]));
  const cartonsAsked = pending.filter((line) => useCarton[line._id]).length;

  const save = async () => {
    const ok = await confirm({
      title: `Save ${pending.length} purchase cost${pending.length === 1 ? '' : 's'}?`,
      message: `Each chosen factory's latest prices (all quantity tiers) are saved on the product as a purchase cost. Buyers never see these.${cartonsAsked ? ` ${cartonsAsked} factory carton${cartonsAsked === 1 ? '' : 's'} will be added to the product's carton options, which buyers do see (size and pcs only).` : ''}`,
      confirmLabel: 'Save costs',
    });
    if (!ok) return;
    try {
      const saved = await saveChoices({
        id: request._id,
        choices: pending.map((line) => ({ lineId: line._id, supplierId: choice[line._id]!, useCarton: Boolean(useCarton[line._id]) })),
      }).unwrap();
      setResult(saved.data);
      setUseCarton({});
      toast.success(`${saved.data.saved} cost${saved.data.saved === 1 ? '' : 's'} saved${saved.data.cartonsAdded ? `, ${saved.data.cartonsAdded} carton${saved.data.cartonsAdded === 1 ? '' : 's'} added` : ''}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save the costs'));
    }
  };

  return (
    <div className="space-y-4">
      {result && (
        <Alert tone="success" title={`${result.saved} cost${result.saved === 1 ? '' : 's'} saved${result.cartonsAdded ? `, ${result.cartonsAdded} carton${result.cartonsAdded === 1 ? '' : 's'} added to products` : ''}`}>
          {result.notes.length > 0 && <ul className="list-disc space-y-0.5 pl-5">{result.notes.map((note) => <li key={note}>{note}</li>)}</ul>}
        </Alert>
      )}
      <Card>
        <CardHeader
          title="Compare"
          description={`USD per piece (per set for sets), FOB ${request.portName || 'port'}. Latest round of each factory. The lowest price at the chosen quantity is marked.`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-border-default bg-surface-card p-1" role="group" aria-label="Quantity">
                {request.tiers.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={tier === t}
                    onClick={() => setTier(t)}
                    className={`rounded-md px-3 py-1 text-sm tabular-nums ${tier === t ? 'bg-accent-muted font-medium text-accent' : 'text-secondary-text hover:text-primaryText'}`}
                  >
                    {qty(t)} pcs
                  </button>
                ))}
              </div>
              <EditOnly>
                <Button size="sm" variant="secondary" onClick={chooseCheapest}>Choose cheapest for all</Button>
              </EditOnly>
            </div>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-sm">
            <thead className="bg-surface-foreground text-left text-xs text-secondary-text">
              <tr>
                <th className="w-64 px-4 py-2 font-medium">Line</th>
                {columns.map((s) => (
                  <th key={s.supplier} className="px-4 py-2 font-medium">
                    {s.name}
                    <span className="block font-normal text-muted-text">Round {latest.get(s.supplier)!.round}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {request.lines.map((line, index) => {
                const best = cheapest(line._id, tier);
                const chosen = choice[line._id];
                const chosenValues = chosen ? valueOf(line._id, chosen) : undefined;
                return (
                  <tr key={line._id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-heading"><span className="tabular-nums text-muted-text">{index + 1}.</span> {line.name}</p>
                      <p className="font-mono text-xs text-muted-text">{line.refCode}</p>
                      <p className="text-xs text-muted-text">{[line.sizeText, line.colour].filter(Boolean).join(' · ')}</p>
                      {line.chosenSupplierName && (
                        <p className="mt-1 text-xs text-success">Saved: {line.chosenSupplierName}{line.chosenAt ? `, ${shortDate(line.chosenAt)}` : ''}</p>
                      )}
                      {!readOnly && chosen && (
                        <label className={`mt-2 flex items-center gap-2 text-xs ${hasCarton(chosenValues) ? 'text-primaryText' : 'text-muted-text'}`}>
                          <input
                            type="checkbox"
                            className="h-3.5 w-3.5"
                            disabled={!hasCarton(chosenValues)}
                            checked={Boolean(useCarton[line._id]) && hasCarton(chosenValues)}
                            onChange={(e) => setUseCarton((c) => ({ ...c, [line._id]: e.target.checked }))}
                          />
                          {hasCarton(chosenValues) ? "Add this factory's carton to the product" : 'No complete carton from this factory'}
                        </label>
                      )}
                    </td>
                    {columns.map((s) => {
                      const v = valueOf(line._id, s.supplier);
                      const price = priceAt(v, tier);
                      const lowest = best?.supplier === s.supplier && price !== undefined;
                      const selected = chosen === s.supplier;
                      const expired = isExpired(v);
                      return (
                        <td key={s.supplier} className={`px-4 py-3 ${selected ? 'bg-accent-muted/60' : ''}`}>
                          {!v || !v.prices.length ? (
                            <span className="text-muted-text">No price</span>
                          ) : (
                            <label className={`block ${readOnly ? '' : 'cursor-pointer'}`}>
                              <span className="flex items-center gap-2">
                                {!readOnly && (
                                  <input
                                    type="radio"
                                    name={`choice-${line._id}`}
                                    className="h-4 w-4"
                                    checked={selected}
                                    onChange={() => setChoice((c) => ({ ...c, [line._id]: s.supplier }))}
                                  />
                                )}
                                <span className={`text-base tabular-nums ${expired ? 'text-muted-text line-through' : 'font-semibold text-heading'}`}>{usd(price)}</span>
                                {lowest && !expired && <Badge tone="success">Lowest</Badge>}
                                {expired && <Badge tone="warning">Expired</Badge>}
                              </span>
                              <span className="mt-1 block text-xs text-secondary-text">
                                {[
                                  v.moq !== undefined ? `MOQ ${qty(v.moq)}` : '',
                                  v.leadTimeDays !== undefined ? `${v.leadTimeDays} days` : '',
                                  price === undefined ? `other tiers: ${v.prices.map((p) => `${usd(p.price)} @ ${qty(p.qty)}`).join(', ')}` : '',
                                ].filter(Boolean).join(' · ')}
                              </span>
                              {cartonText(v) && <span className="block text-xs text-muted-text">{cartonText(v)}</span>}
                              {(v.samplePrice !== undefined || v.sampleDays !== undefined) && (
                                <span className="block text-xs text-muted-text">
                                  Sample {usd(v.samplePrice)}{v.sampleDays !== undefined ? ` · ${v.sampleDays} days` : ''}
                                </span>
                              )}
                              {v.validUntil && <span className="block text-xs text-muted-text">Valid until {shortDate(v.validUntil)}</span>}
                              {v.remarks && <span className="mt-1 block text-xs italic text-secondary-text">“{v.remarks}”</span>}
                            </label>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <EditOnly>
        <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-end gap-3 rounded-t-xl border border-b-0 border-border-default bg-surface-card px-4 py-3 shadow-sm">
          <span className="mr-auto text-sm text-secondary-text">
            {pending.length ? `${pending.length} line${pending.length === 1 ? '' : 's'} to save${cartonsAsked ? ` · ${cartonsAsked} carton${cartonsAsked === 1 ? '' : 's'}` : ''}` : 'Choose a factory per line'}
          </span>
          <Button onClick={() => void save()} disabled={!pending.length} loading={saving} loadingText="Saving…">Save chosen costs</Button>
        </div>
      </EditOnly>
    </div>
  );
}
