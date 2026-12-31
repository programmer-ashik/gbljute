'use client';

import { useId } from 'react';
import { fillText, shippingText } from '@/i18n/shipping';
import { pickLocalized } from '@/utils/productDisplay';
import type { ContainerPlanType, Language } from '@/types';
import type { ShipmentPlan } from './useShipmentPlan';

const eur = (language: Language) =>
  new Intl.NumberFormat(language === 'ar' ? 'ar' : language, { style: 'currency', currency: 'EUR' });
const number = (language: Language, digits = 0) =>
  new Intl.NumberFormat(language === 'ar' ? 'ar' : language, { maximumFractionDigits: digits, minimumFractionDigits: digits });

/** Loading port, load summary and container fill for the quotation. */
export function ShipmentPlanner({ plan, language }: { plan: ShipmentPlan; language: Language }) {
  const copy = shippingText(language);
  const id = useId();
  const money = eur(language);
  const { load, fills, suggested, ports, port, charges, updateChoice } = plan;
  const selectedType: ContainerPlanType | null = plan.plan?.type ?? null;
  const pricesHidden = Boolean(port && port.charges.length > 0 && !charges.complete);

  const options: Array<{ type: ContainerPlanType; title: string; detail: string; pct: number | null; warn: boolean }> = [
    { type: 'lcl', title: copy.lcl, detail: copy.lclHint, pct: null, warn: false },
    ...fills.map((fill) => ({
      type: fill.type,
      title: copy.plan[fill.type],
      detail: [
        fillText(copy.fill, { count: fill.count, label: copy.plan[fill.type], pct: number(language).format(fill.fillPct) }),
        fill.weightPct != null ? fillText(copy.weightFill, { pct: number(language).format(fill.weightPct) }) : '',
      ]
        .filter(Boolean)
        .join(' · '),
      pct: Math.min(100, fill.fillPct),
      warn: (fill.weightPct ?? 0) > 100,
    })),
  ];

  return (
    <section aria-labelledby={`${id}-title`} className="border border-line bg-canvas p-5 sm:p-6">
      <h2 id={`${id}-title`} className="font-display text-xl font-semibold text-ink">{copy.shipmentTitle}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-muted">{copy.shipmentIntro}</p>

      {/* Port */}
      <div className="mt-6">
        {ports.length === 0 ? (
          <p className="text-sm text-ink-muted">{plan.portsLoading ? '…' : copy.noPorts}</p>
        ) : (
          <label className="block max-w-md text-sm">
            <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.port}</span>
            <select
              className="mt-2 w-full border border-line bg-transparent px-3 py-2.5 text-sm outline-none focus:border-ink"
              value={port?._id ?? ''}
              onChange={(event) => updateChoice({ portId: event.target.value })}
            >
              {ports.map((item) => (
                <option key={item._id} value={item._id}>
                  {[item.name, item.code, item.country].filter(Boolean).join(' · ')}
                </option>
              ))}
            </select>
            {port?.note && pickLocalized(port.note, language) ? (
              <span className="mt-1.5 block text-xs text-ink-muted">{pickLocalized(port.note, language)}</span>
            ) : null}
          </label>
        )}
      </div>

      {/* Load */}
      {load.cbm <= 0 ? (
        <p className="mt-6 text-sm text-ink-muted">{plan.hasItems ? copy.volumeMissing : copy.emptyLoad}</p>
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-3 gap-4 border-y border-line py-4 text-sm">
            <div>
              <dt className="text-xs text-ink-muted">{copy.volume}</dt>
              <dd className="mt-1 font-semibold tabular-nums">{number(language, 3).format(load.cbm)} m³</dd>
              {!load.cbmComplete ? <dd className="mt-0.5 text-[11px] text-ink-muted">{copy.weightPartial}</dd> : null}
            </div>
            <div>
              <dt className="text-xs text-ink-muted">{copy.cartons}</dt>
              <dd className="mt-1 font-semibold tabular-nums">{load.cartons > 0 ? number(language).format(load.cartons) : '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">{copy.weight}</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {load.weightKg > 0 ? `${number(language).format(load.weightKg)} kg` : '—'}
              </dd>
              {!load.weightComplete ? <dd className="mt-0.5 text-[11px] text-ink-muted">{copy.weightPartial}</dd> : null}
            </div>
          </dl>

          {/* Container */}
          <fieldset className="mt-6">
            <legend className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.container}</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {options.map((option) => {
                const checked = selectedType === option.type;
                return (
                  <label
                    key={option.type}
                    className={`flex cursor-pointer gap-3 border p-4 transition-colors ${
                      checked ? 'border-forest bg-sand/40' : 'border-line hover:border-ink-muted'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${id}-plan`}
                      className="mt-1 h-4 w-4 accent-[#1f3d2b]"
                      checked={checked}
                      onChange={() => updateChoice({ planType: option.type })}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink">{option.title}</span>
                        {suggested?.type === option.type ? (
                          <span className="rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white">
                            {copy.suggested}
                          </span>
                        ) : null}
                      </span>
                      <span className={`mt-1 block text-xs ${option.warn ? 'text-red-800' : 'text-ink-muted'}`}>{option.detail}</span>
                      {option.pct != null ? (
                        <span className="mt-2 block h-1.5 bg-sand" aria-hidden="true">
                          <span className="block h-1.5 bg-sage-dark" style={{ width: `${option.pct}%` }} />
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="mt-3 text-xs leading-5 text-ink-muted">{copy.fillNote}</p>
          </fieldset>
        </>
      )}

      {/* Port charges */}
      {port ? (
        <div className="mt-6">
          <h3 className="text-xs uppercase tracking-[0.14em] text-ink-muted">{copy.portCharges}</h3>
          {pricesHidden ? (
            <p className="mt-2 text-sm text-ink-muted">{copy.portChargesHidden}</p>
          ) : port.charges.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">{copy.noPortCharges}</p>
          ) : (
            <>
              <ul className="mt-2 divide-y divide-line border-y border-line text-sm">
                {charges.lines.map((line, index) => (
                  <li key={index} className="flex items-baseline justify-between gap-4 py-2">
                    <span className="min-w-0">
                      {pickLocalized(line.label, language)}
                      <span className="ml-2 text-xs text-ink-muted">
                        {line.basis === 'shipment'
                          ? copy.basis.shipment
                          : `${number(language, line.basis === 'cbm' ? 3 : 0).format(line.quantity)} × ${money.format(line.rate)}`}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{money.format(line.total)}</span>
                  </li>
                ))}
                <li className="flex justify-between gap-4 py-2 font-semibold">
                  <span>{copy.portCharges}</span>
                  <span className="tabular-nums">{money.format(charges.total)}</span>
                </li>
              </ul>
              {plan.usdPerEur ? (
                <p className="mt-2 text-xs text-ink-muted">{fillText(copy.converted, { rate: plan.usdPerEur })}</p>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
