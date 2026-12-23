'use client';

import { useId, useMemo } from 'react';
import { useGetAppSettingsQuery, useGetImportRatesQuery } from '@/services/api';
import { shippingText } from '@/i18n/shipping';
import { normalizeFxRates } from '@/utils/money';
import { quoteItemName } from '@/utils/quoteLine';
import { EMPTY_LANDED_INPUTS, landedCost, landedLinesFromItems, type LandedInputs } from '@/utils/shipping';
import type { Language, QuoteDraftItem } from '@/types';
import type { ShipmentPlan } from './useShipmentPlan';

type NumberKey = Exclude<keyof LandedInputs, 'mode'>;

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Landed cost from FOB to the buyer's warehouse, with the buyer's own figures. */
export function LandedCostCalculator({
  plan,
  items,
  language,
}: {
  plan: ShipmentPlan;
  items: QuoteDraftItem[];
  language: Language;
}) {
  const copy = shippingText(language);
  const id = useId();
  const locale = language === 'ar' ? 'ar' : language;
  const money = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }), [locale]);
  const kg = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }), [locale]);
  const { data: ratesData } = useGetImportRatesQuery();
  const { data: settingsData } = useGetAppSettingsQuery();
  const usdPerEur = normalizeFxRates(settingsData?.data?.fxRates).usdPerEur;
  const rates = ratesData?.data?.rates ?? null;
  const { choice, updateChoice, load, charges } = plan;

  const lines = useMemo(() => landedLinesFromItems(items), [items]);
  const fob = lines.reduce((sum, line) => sum + (line.fob ?? 0), 0);

  // The admin's reviewed rates, as a starting point the buyer can overwrite.
  const prefill = useMemo((): Partial<LandedInputs> | null => {
    if (!rates) return null;
    const toEur = rates.currency === 'USD' && usdPerEur > 0 ? 1 / usdPerEur : 1;
    const container = plan.plan;
    const seaRate =
      container?.type === 'twentyFoot' ? rates.seaFreightTwenty : container?.type === 'fortyFoot' ? rates.seaFreightForty : 0;
    const seaFreight = round2(seaRate * (container?.count ?? 0) * toEur);
    return {
      seaFreight,
      insurance: round2(((fob + seaFreight) * rates.insurancePercentage) / 100),
      vatPct: rates.vatRate,
      clearance: round2((rates.handlingFee + rates.documentationFee) * toEur),
    };
  }, [rates, usdPerEur, plan.plan, fob]);

  const inputs: LandedInputs = useMemo(() => {
    const base = !choice.costsEdited && prefill ? { ...choice.costs, ...prefill } : choice.costs;
    // Air: the cartons' weight is the starting point for the actual weight.
    return base.airActualKg > 0 || load.weightKg <= 0 ? base : { ...base, airActualKg: load.weightKg };
  }, [choice.costs, choice.costsEdited, prefill, load.weightKg]);

  const result = useMemo(() => landedCost(lines, charges.total, inputs), [lines, charges.total, inputs]);
  const set = (patch: Partial<LandedInputs>) => updateChoice({ costs: { ...inputs, ...patch }, costsEdited: true });
  const allUnpriced = lines.length > 0 && result.unpricedLines === lines.length;

  const field = (key: NumberKey, label: string, unit: string, hint?: string, max?: number) => (
    <label className="block text-sm" key={key}>
      <span className="text-xs text-ink-muted">{label}</span>
      <span className="relative mt-1 block">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={max}
          step="any"
          value={inputs[key] === 0 ? '' : inputs[key]}
          placeholder="0"
          onChange={(event) => {
            const value = event.target.value === '' ? 0 : Number(event.target.value);
            if (Number.isFinite(value) && value >= 0 && (max === undefined || value <= max)) set({ [key]: value });
          }}
          className="w-full border border-line bg-transparent py-2 pl-3 pr-14 text-sm tabular-nums outline-none focus:border-ink"
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-ink-muted">{unit}</span>
      </span>
      {hint ? <span className="mt-1 block text-[11px] leading-4 text-ink-muted">{hint}</span> : null}
    </label>
  );

  const rows: Array<[string, number, boolean?]> = [
    [copy.fob, result.fob],
    [copy.portCharges, result.portCharges],
    [copy.freight, result.freight],
    [copy.insurance, result.insurance],
    [copy.customsValue, result.customsValue, true],
    [copy.duty, result.duty],
    [copy.clearance, result.clearance],
    [copy.inland, result.inland],
    [copy.other, result.other],
  ];

  return (
    <section aria-labelledby={`${id}-title`} className="border border-line bg-canvas p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 id={`${id}-title`} className="font-display text-xl font-semibold text-ink">{copy.landedTitle}</h2>
          <p className="mt-2 text-sm leading-6 text-ink-muted">{copy.landedIntro}</p>
          {prefill && !choice.costsEdited ? <p className="mt-1 text-sm leading-6 text-ink">{copy.landedIntroRates}</p> : null}
        </div>
        <div className="flex flex-wrap gap-3 text-xs">
          {prefill && choice.costsEdited ? (
            <button type="button" className="underline underline-offset-4" onClick={() => updateChoice({ costsEdited: false })}>
              {copy.useRates}
            </button>
          ) : null}
          <button
            type="button"
            className="text-ink-muted underline underline-offset-4"
            onClick={() => updateChoice({ costs: { ...EMPTY_LANDED_INPUTS, mode: inputs.mode }, costsEdited: true })}
          >
            {copy.clear}
          </button>
        </div>
      </div>
      <p className="mt-3 text-xs text-ink-muted">{copy.currencyNote}</p>
      {allUnpriced ? <p className="mt-3 border-l-2 border-jute bg-sand/40 px-3 py-2 text-sm">{copy.locked}</p> : null}

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* Inputs */}
        <div className="space-y-5">
          <fieldset>
            <legend className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.freightMode}</legend>
            <div className="mt-2 inline-flex border border-line" role="radiogroup">
              {(['sea', 'air'] as const).map((mode) => (
                <label
                  key={mode}
                  className={`cursor-pointer px-4 py-2 text-sm ${inputs.mode === mode ? 'bg-forest text-white' : 'text-ink'}`}
                >
                  <input
                    type="radio"
                    name={`${id}-mode`}
                    className="sr-only"
                    checked={inputs.mode === mode}
                    onChange={() => set({ mode })}
                  />
                  {mode === 'sea' ? copy.sea : copy.air}
                </label>
              ))}
            </div>
          </fieldset>

          {inputs.mode === 'sea' ? (
            field('seaFreight', copy.seaFreight, 'EUR')
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {field('airRatePerKg', copy.airRate, 'EUR/kg')}
              {field('airActualKg', copy.airActual, 'kg')}
              {field('airDivisor', copy.airDivisor, 'cm³/kg', copy.airDivisorHint)}
              <div className="text-sm">
                <p className="text-xs text-ink-muted">{copy.volumetric}</p>
                <p className="mt-1 tabular-nums">{kg.format(result.volumetricKg)} kg</p>
                <p className="mt-2 text-xs text-ink-muted">{copy.chargeable}</p>
                <p className="mt-1 font-semibold tabular-nums">{kg.format(result.chargeableKg)} kg</p>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {field('insurance', copy.insurance, 'EUR')}
            {field('dutyPct', copy.dutyPct, '%', copy.dutyHint, 100)}
            {field('clearance', copy.clearance, 'EUR')}
            {field('inland', copy.inland, 'EUR')}
            {field('other', copy.other, 'EUR')}
            {field('vatPct', copy.vatPct, '%', undefined, 100)}
          </div>
        </div>

        {/* Results */}
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.estimate}</p>
          <dl className="mt-2 divide-y divide-line border-y border-line text-sm" aria-live="polite">
            {rows.map(([label, amount, subtotal]) => (
              <div key={label} className={`flex justify-between gap-4 py-2 ${subtotal ? 'text-ink-muted' : ''}`}>
                <dt>{label}</dt>
                <dd className="shrink-0 tabular-nums">{money.format(amount)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 py-3 text-base font-semibold">
              <dt>{copy.landedExVat}</dt>
              <dd className="shrink-0 tabular-nums">{money.format(result.landedExVat)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2 text-ink-muted">
              <dt>{copy.vat}</dt>
              <dd className="shrink-0 tabular-nums">{money.format(result.vat)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs leading-5 text-ink-muted">{copy.vatNote}</p>
          {result.unpricedLines > 0 && !allUnpriced ? <p className="mt-1 text-xs leading-5 text-ink-muted">{copy.unpriced}</p> : null}
        </div>
      </div>

      {items.length > 0 ? (
        <div className="mt-8">
          <h3 className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.perProduct}</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-muted">
                  <th scope="col" className="py-2 pr-3 font-normal">{copy.product}</th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">{copy.qty}</th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">{copy.fob}</th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">{copy.shared}</th>
                  <th scope="col" className="py-2 text-right font-normal">{copy.perUnit}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.lines.map((line, index) => {
                  const item = items[index]!;
                  return (
                    <tr key={line.key}>
                      <th scope="row" className="max-w-[16rem] py-2 pr-3 text-left font-normal">
                        <span className="line-clamp-2">{quoteItemName(item, language)}</span>
                      </th>
                      <td className="py-2 pr-3 text-right tabular-nums">{line.quantity.toLocaleString(locale)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{line.fob == null ? copy.onRequest : money.format(line.fob)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{money.format(line.sharedCost)}</td>
                      <td className="py-2 text-right font-semibold tabular-nums">
                        {line.perUnit == null ? '—' : money.format(line.perUnit)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  );
}
