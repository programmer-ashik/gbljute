'use client';

import { useId, useMemo, useState } from 'react';
import { useGetAppSettingsQuery } from '@/services/api';
import { containersFromSettings } from '@/utils/cbm';
import { containerFills, suggestPlan, type BoqLoad } from '@/utils/shipping';
import { homeInteractiveText } from '@/i18n/homeInteractive';
import { fillText, shippingText } from '@/i18n/shipping';
import { LOCALE_INTL } from '@/i18n/locales';
import type { Language } from '@/types';

/** Example values only, so the result is not empty on first view. */
const EXAMPLE = { length: '60', width: '40', height: '50', pcs: '50', qty: '5000', weight: '' };
type Field = keyof typeof EXAMPLE;

const num = (value: string) => {
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : NaN;
};

/**
 * Carton CBM = L × W × H (cm) ÷ 1,000,000; cartons = ceil(quantity ÷ pieces per carton).
 * Container sizes and the loading allowance come from the admin's settings, the same as the shipment planner.
 */
export function CbmEstimator({ language }: { language: Language }) {
  const copy = homeInteractiveText(language).estimate;
  const ship = shippingText(language);
  const { data } = useGetAppSettingsQuery();
  const [values, setValues] = useState(EXAMPLE);
  const id = useId();
  const locale = LOCALE_INTL[language] ?? 'en-GB';
  const number = (value: number, digits = 0) => value.toLocaleString(locale, { maximumFractionDigits: digits });
  const containers = useMemo(() => containersFromSettings(data?.data?.container), [data]);

  const length = num(values.length);
  const width = num(values.width);
  const height = num(values.height);
  const pcs = num(values.pcs);
  const qty = num(values.qty);
  const weight = values.weight.trim() === '' ? 0 : num(values.weight);
  const valid = [length, width, height, pcs, qty].every((value) => value > 0) && Number.isInteger(pcs) && Number.isInteger(qty) && weight >= 0;

  const result = useMemo(() => {
    if (!valid) return null;
    const cartonCbm = (length * width * height) / 1_000_000;
    const cartons = Math.ceil(qty / pcs);
    const load: BoqLoad = {
      cbm: Math.round(cartons * cartonCbm * 10000) / 10000,
      cbmComplete: true,
      cartons,
      weightKg: Math.round(cartons * weight * 100) / 100,
      weightComplete: weight > 0,
    };
    const fills = containerFills(load, containers);
    return { cartonCbm, load, fills, plan: suggestPlan(load, fills) };
  }, [valid, length, width, height, pcs, qty, weight, containers]);

  const field = (name: Field, label: string, extra?: { optional?: boolean; decimal?: boolean }) => (
    <div>
      <label htmlFor={`${id}-${name}`} className='block text-xs text-ink-muted'>
        {label}
        {extra?.optional && <span className='text-ink-muted/80'> · {copy.optional}</span>}
      </label>
      <input
        id={`${id}-${name}`}
        type='number'
        inputMode={extra?.decimal ? 'decimal' : 'numeric'}
        min={0}
        step={extra?.decimal ? 'any' : 1}
        dir='ltr'
        value={values[name]}
        onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
        className='mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-end text-sm tabular-nums text-ink focus-visible:border-forest focus-visible:outline-2 focus-visible:outline-forest/30'
      />
    </div>
  );

  return (
    <div className='rounded-xl border border-line bg-canvas p-6'>
      <h3 className='font-display text-lg font-semibold text-ink'>{copy.title}</h3>
      <p className='mt-1 text-sm leading-relaxed text-ink-muted'>{copy.intro}</p>

      <form className='mt-5 space-y-4' onSubmit={(event) => event.preventDefault()} aria-describedby={`${id}-result`}>
        <fieldset>
          <legend className='text-xs font-medium uppercase tracking-[0.14em] text-ink-muted'>{copy.carton}</legend>
          <div className='mt-2 grid grid-cols-3 gap-3'>
            {field('length', copy.length, { decimal: true })}
            {field('width', copy.width, { decimal: true })}
            {field('height', copy.height, { decimal: true })}
          </div>
        </fieldset>
        <div className='grid gap-3 sm:grid-cols-3'>
          {field('pcs', copy.pcs)}
          {field('qty', copy.qty)}
          {field('weight', copy.weight, { optional: true, decimal: true })}
        </div>
      </form>

      <div id={`${id}-result`} aria-live='polite' className='mt-6 border-t border-line pt-5'>
        <p className='sr-only'>{copy.result}</p>
        {!result ? (
          <p className='text-sm text-ink'>{copy.invalid}</p>
        ) : (
          <>
            <dl className='grid grid-cols-3 gap-3'>
              <div>
                <dt className='text-xs text-ink-muted'>{ship.cartons}</dt>
                <dd className='mt-1 font-semibold tabular-nums text-ink'>{number(result.load.cartons)}</dd>
              </div>
              <div>
                <dt className='text-xs text-ink-muted'>{ship.volume}</dt>
                <dd className='mt-1 font-semibold tabular-nums text-ink'>{number(result.load.cbm, 2)} m³</dd>
              </div>
              <div>
                <dt className='text-xs text-ink-muted'>{ship.weight}</dt>
                <dd className='mt-1 font-semibold tabular-nums text-ink'>{result.load.weightKg > 0 ? `${number(result.load.weightKg)} kg` : '–'}</dd>
              </div>
            </dl>
            <p className='mt-1 text-xs text-ink-muted'>{fillText(copy.perCarton, { cbm: number(result.cartonCbm, 4) })}</p>

            <ul className='mt-5 space-y-3'>
              {result.plan?.type === 'lcl' && (
                <li className='rounded-md border border-jute/60 bg-jute/10 px-3 py-2 text-sm text-ink'>
                  <span className='font-medium'>{ship.lcl}</span>
                  <span className='ms-2 rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-canvas'>
                    {ship.suggested}
                  </span>
                  <span className='mt-0.5 block text-xs text-ink-muted'>{ship.lclHint}</span>
                </li>
              )}
              {result.fills.map((fill) => {
                const suggested = result.plan?.type === fill.type;
                const pct = Math.min(100, Math.max(0, fill.fillPct));
                return (
                  <li key={fill.type}>
                    <div className='flex flex-wrap items-baseline justify-between gap-2 text-sm'>
                      <span className='text-ink'>
                        {fillText(ship.fill, { count: fill.count, label: ship.plan[fill.type], pct: number(fill.fillPct) })}
                        {fill.weightPct != null && <span className='text-ink-muted'> · {fillText(ship.weightFill, { pct: number(fill.weightPct) })}</span>}
                      </span>
                      {suggested && (
                        <span className='rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-canvas'>
                          {ship.suggested}
                        </span>
                      )}
                    </div>
                    <div className='mt-1.5 h-1.5 overflow-hidden rounded-full bg-line' aria-hidden='true'>
                      <div className={`h-full rounded-full ${suggested ? 'bg-forest' : 'bg-sage'}`} style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className='mt-4 text-xs leading-relaxed text-ink-muted'>{ship.fillNote}</p>
          </>
        )}
      </div>
    </div>
  );
}
