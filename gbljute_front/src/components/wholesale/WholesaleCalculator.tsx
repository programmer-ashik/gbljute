'use client';

import { useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useAppDispatch, useAppSelector } from '@/store';
import { replaceQuoteItems } from '@/store';
import { useLazyGetProductByIdQuery } from '@/services/api';
import { t } from '@/i18n/dictionary';
import {
  CONTAINERS,
  calcLineMetrics,
  currentWholesaleLoad,
  emptyCalcLine,
  optimizeWholesaleLoad,
  type ContainerId,
  type QtyMode,
  type WholesaleCalcLine,
} from '@/utils/cbm';
import { calcLineFromQuoteAndProduct } from '@/utils/quoteDraft';
import { downloadWholesaleQuotePdf } from '@/utils/wholesaleQuotePdf';
import type { Language, Product, QuoteDraftItem, UnitType } from '@/types';

const UNIT_OPTIONS: UnitType[] = ['piece', 'set', 'dozen'];
const QTY_MODES: QtyMode[] = ['units', 'cartons'];
const fieldClass = 'w-full border border-line bg-transparent px-2 py-1.5 text-sm outline-none';

function money(value: number) {
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function num(value: string) {
  const next = Number(value);
  return Number.isFinite(next) ? next : 0;
}

export function WholesaleCalculator({ language }: { language: Language }) {
  const copy = t(language);
  const dispatch = useAppDispatch();
  const quoteItems = useAppSelector((state) => state.quote.items);
  const [getProductById] = useLazyGetProductByIdQuery();
  const [open, setOpen] = useState(false);
  const [containerId, setContainerId] = useState<ContainerId>('fortyFoot');
  const [rows, setRows] = useState<WholesaleCalcLine[]>([emptyCalcLine()]);
  const [downloading, setDownloading] = useState(false);
  const hydrateGen = useRef(0);

  const container = CONTAINERS.find((item) => item.id === containerId) ?? CONTAINERS[1]!;
  const current = useMemo(() => currentWholesaleLoad(rows, container), [rows, container]);
  const optimized = useMemo(() => optimizeWholesaleLoad(rows, container), [rows, container]);

  const seedRows = (items: QuoteDraftItem[], products: Record<string, Product> = {}) => {
    const mapped = items
      .filter((item) => item.productId)
      .map((item) => calcLineFromQuoteAndProduct(item, products[item.productId]));
    setRows(mapped.length ? mapped : [emptyCalcLine()]);
  };

  const openTool = () => {
    const items = quoteItems.filter((item) => item.productId);
    const gen = ++hydrateGen.current;
    seedRows(items);
    setOpen(true);
    if (!items.length) return;
    void Promise.all(
      items.map(async (item) => {
        try {
          const result = await getProductById({ id: item.productId, lang: language }).unwrap();
          return [item.productId, result.data] as const;
        } catch {
          return [item.productId, undefined] as const;
        }
      }),
    ).then((entries) => {
      if (gen !== hydrateGen.current) return;
      const products: Record<string, Product> = {};
      for (const [id, product] of entries) {
        if (product) products[id] = product;
      }
      setRows((currentRows) => {
        if (!currentRows.some((row) => row.id && items.some((item) => item.productId === row.id))) {
          return currentRows;
        }
        return currentRows.map((row) => {
          const item = items.find((entry) => entry.productId === row.id);
          if (!item) return row;
          const filled = calcLineFromQuoteAndProduct(item, products[row.id]);
          return {
            ...row,
            unitsPerCarton:
              row.unitsPerCarton > 1 ? row.unitsPerCarton : filled.unitsPerCarton,
            lengthCm: filled.lengthCm > 0 ? filled.lengthCm : row.lengthCm,
            widthCm: filled.widthCm > 0 ? filled.widthCm : row.widthCm,
            heightCm: filled.heightCm > 0 ? filled.heightCm : row.heightCm,
            fobPerUnit: row.fobPerUnit > 0 ? row.fobPerUnit : filled.fobPerUnit,
          };
        });
      });
    });
  };

  const patchRow = (id: string, patch: Partial<WholesaleCalcLine>) => {
    setRows((currentRows) =>
      currentRows.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  };

  const addRow = () => setRows((currentRows) => [...currentRows, emptyCalcLine()]);

  const removeRow = (id: string) => {
    setRows((currentRows) => {
      const next = currentRows.filter((row) => row.id !== id);
      return next.length ? next : [emptyCalcLine()];
    });
  };

  const applyMix = () => {
    if (!optimized.lines.length) {
      toast.error(copy.quote.noPacking);
      return;
    }
    const byId = new Map(quoteItems.map((item) => [item.productId, item]));
    const next: QuoteDraftItem[] = optimized.lines.map((line) => {
      const existing = byId.get(line.id);
      const source = rows.find((row) => row.id === line.id);
      const metrics = source ? calcLineMetrics(source) : null;
      if (existing) {
        return { ...existing, quantity: line.units };
      }
      return {
        productId: line.id,
        name: line.name,
        quantity: line.units,
        unitType: line.unitType,
        nativeUnitType: line.unitType,
        unitPrice: source?.fobPerUnit ?? 0,
        cbmPerUnit: metrics && metrics.unitsPerCarton ? metrics.cartonCbm / metrics.unitsPerCarton : 0,
        boxSize: source
          ? { length: source.lengthCm, width: source.widthCm, height: source.heightCm }
          : undefined,
        unitsPerBox: source?.unitsPerCarton,
        cartonWeightKg: source?.cartonWeightKg,
      };
    });
    dispatch(replaceQuoteItems(next));
    toast.success(copy.quote.applyMix);
    setOpen(false);
  };

  const onDownload = async () => {
    const named = rows.filter((row) => row.name.trim());
    if (!named.length) {
      toast.error(copy.quote.empty);
      return;
    }
    setDownloading(true);
    try {
      await downloadWholesaleQuotePdf({
        container,
        current,
        optimized,
        rows: named,
      });
    } catch {
      toast.error(copy.quote.previewFailed);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openTool}
        className="rounded-full border border-ink px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em]"
      >
        {copy.quote.calculateCbm}
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-3 sm:p-6">
          <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden bg-canvas shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
              <div>
                <p className="text-sm font-semibold">{copy.quote.cbmTitle}</p>
                <p className="mt-1 text-xs text-ink-muted">{copy.quote.stowageNote}</p>
              </div>
              <button
                type="button"
                className="text-sm text-ink-muted"
                onClick={() => setOpen(false)}
              >
                {copy.quote.closePreview}
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <div className="flex flex-wrap gap-2">
                {CONTAINERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setContainerId(item.id)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${
                      item.id === containerId
                        ? 'bg-ink text-canvas'
                        : 'border border-line text-ink-muted'
                    }`}
                  >
                    {item.label} · {item.usableCbm} CBM · {item.maxWeightKg / 1000}t
                  </button>
                ))}
              </div>

              <div className="mt-4 overflow-x-auto border border-line">
                <table className="min-w-[1100px] w-full text-left text-sm">
                  <thead className="bg-sand text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                    <tr>
                      <th className="px-2 py-2">{copy.quote.products}</th>
                      <th className="px-2 py-2">{copy.quote.unit}</th>
                      <th className="px-2 py-2">{copy.quote.carton}</th>
                      <th className="px-2 py-2">L × W × H</th>
                      <th className="px-2 py-2">{copy.quote.cartonWeight}</th>
                      <th className="px-2 py-2">{copy.quote.fobPrice}</th>
                      <th className="px-2 py-2">{copy.quote.desiredQty}</th>
                      <th className="px-2 py-2">{copy.quote.cbm}</th>
                      <th className="px-2 py-2"> </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const metrics = calcLineMetrics(row);
                      return (
                        <tr key={row.id} className="border-t border-line align-top">
                          <td className="px-2 py-2">
                            <input
                              value={row.name}
                              onChange={(event) => patchRow(row.id, { name: event.target.value })}
                              className={`${fieldClass} min-w-40`}
                              placeholder={copy.quote.products}
                            />
                          </td>
                          <td className="px-2 py-2">
                            <select
                              value={row.unitType}
                              onChange={(event) =>
                                patchRow(row.id, { unitType: event.target.value as UnitType })
                              }
                              className={fieldClass}
                            >
                              {UNIT_OPTIONS.map((unit) => (
                                <option key={unit} value={unit}>
                                  {unit}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={1}
                              value={row.unitsPerCarton}
                              onChange={(event) =>
                                patchRow(row.id, { unitsPerCarton: Math.max(1, num(event.target.value)) })
                              }
                              className={`${fieldClass} mt-1`}
                              title={copy.quote.carton}
                            />
                          </td>
                          <td className="px-2 py-2 text-xs text-ink-muted">
                            {metrics.unitsPerCarton} / ctn
                          </td>
                          <td className="px-2 py-2">
                            <div className="flex gap-1">
                              <input
                                type="number"
                                min={0}
                                value={row.lengthCm || ''}
                                onChange={(event) =>
                                  patchRow(row.id, { lengthCm: num(event.target.value) })
                                }
                                className={fieldClass}
                                placeholder="L"
                              />
                              <input
                                type="number"
                                min={0}
                                value={row.widthCm || ''}
                                onChange={(event) =>
                                  patchRow(row.id, { widthCm: num(event.target.value) })
                                }
                                className={fieldClass}
                                placeholder="W"
                              />
                              <input
                                type="number"
                                min={0}
                                value={row.heightCm || ''}
                                onChange={(event) =>
                                  patchRow(row.id, { heightCm: num(event.target.value) })
                                }
                                className={fieldClass}
                                placeholder="H"
                              />
                            </div>
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={row.cartonWeightKg || ''}
                              onChange={(event) =>
                                patchRow(row.id, { cartonWeightKg: num(event.target.value) })
                              }
                              className={fieldClass}
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={row.fobPerUnit || ''}
                              onChange={(event) =>
                                patchRow(row.id, { fobPerUnit: num(event.target.value) })
                              }
                              className={fieldClass}
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min={0}
                              value={row.desiredQty || ''}
                              onChange={(event) =>
                                patchRow(row.id, { desiredQty: num(event.target.value) })
                              }
                              className={fieldClass}
                            />
                            <select
                              value={row.qtyMode}
                              onChange={(event) =>
                                patchRow(row.id, { qtyMode: event.target.value as QtyMode })
                              }
                              className={`${fieldClass} mt-1`}
                            >
                              {QTY_MODES.map((mode) => (
                                <option key={mode} value={mode}>
                                  {mode === 'units' ? copy.quote.qtyInUnits : copy.quote.qtyInCartons}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-2 py-2 text-xs text-ink-muted">
                            {metrics.cartonCbm.toFixed(4)}
                            <div>${money(metrics.valueDensity)}</div>
                          </td>
                          <td className="px-2 py-2">
                            <button
                              type="button"
                              onClick={() => removeRow(row.id)}
                              className="text-xs text-ink-muted"
                            >
                              ×
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                onClick={addRow}
                className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted"
              >
                + {copy.quote.addRow}
              </button>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <SummaryCard
                  title={copy.quote.currentLoad}
                  cbm={current.totalCbm}
                  weight={current.totalWeightKg}
                  value={current.totalValue}
                  fill={current.fillPct}
                  weightPct={current.weightPct}
                  limitCbm={container.usableCbm}
                  limitKg={container.maxWeightKg}
                />
                <SummaryCard
                  title={`${copy.quote.bestMix} · ${container.label}`}
                  cbm={optimized.totalCbm}
                  weight={optimized.totalWeightKg}
                  value={optimized.totalValue}
                  fill={optimized.fillPct}
                  weightPct={optimized.weightPct}
                  limitCbm={container.usableCbm}
                  limitKg={container.maxWeightKg}
                  accent
                />
                <div className="border border-line p-4 text-sm">
                  <p className="text-xs uppercase tracking-[0.14em] text-ink-muted">
                    {copy.quote.usableVolume}
                  </p>
                  <p className="mt-2 font-medium">
                    {container.usableCbm} CBM / {container.maxWeightKg.toLocaleString()} kg
                  </p>
                  <p className="mt-3 text-xs text-ink-muted">{copy.quote.stowageNote}</p>
                </div>
              </div>

              {optimized.lines.length ? (
                <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
                  {optimized.lines.map((line) => (
                    <li key={line.id} className="flex flex-wrap justify-between gap-3 py-2">
                      <span>
                        {line.name} · {line.cartons} ctn · {line.units} {line.unitType}
                      </span>
                      <span className="text-ink-muted">
                        {line.cbm.toFixed(4)} CBM · {line.weightKg.toFixed(0)} kg · ${money(line.fobValue)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-line px-5 py-3">
              <button
                type="button"
                disabled={downloading}
                onClick={() => void onDownload()}
                className="rounded-full border border-line px-4 py-2 text-xs uppercase tracking-[0.16em] disabled:opacity-40"
              >
                {copy.quote.downloadQuotePdf}
              </button>
              <button
                type="button"
                onClick={applyMix}
                className="rounded-full bg-ink px-4 py-2 text-xs uppercase tracking-[0.16em] text-canvas"
              >
                {copy.quote.applyMix}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function SummaryCard({
  title,
  cbm,
  weight,
  value,
  fill,
  weightPct,
  limitCbm,
  limitKg,
  accent,
}: {
  title: string;
  cbm: number;
  weight: number;
  value: number;
  fill: number;
  weightPct: number;
  limitCbm: number;
  limitKg: number;
  accent?: boolean;
}) {
  const over = cbm > limitCbm || weight > limitKg;
  return (
    <div className={`border p-4 text-sm ${accent ? 'border-sage-dark bg-sand/50' : 'border-line'}`}>
      <p className="text-xs uppercase tracking-[0.14em] text-ink-muted">{title}</p>
      <p className="mt-2 font-medium">${money(value)} FOB</p>
      <p className={`mt-1 ${over ? 'text-jute' : 'text-ink-muted'}`}>
        {cbm.toFixed(4)} / {limitCbm} CBM ({fill.toFixed(1)}%)
      </p>
      <p className={`mt-1 ${over ? 'text-jute' : 'text-ink-muted'}`}>
        {weight.toFixed(0)} / {limitKg.toLocaleString()} kg ({weightPct.toFixed(1)}%)
      </p>
    </div>
  );
}
