'use client';

import { useId } from 'react';
import { fillText, shippingText } from '@/i18n/shipping';
import { pickLocalized } from '@/utils/productDisplay';
import type { CartonOption, Language } from '@/types';

const cbmOf = (carton: CartonOption) => (carton.lengthCm * carton.widthCm * carton.heightCm) / 1_000_000;

/** The cartons the product ships in; buyers choose one (no custom sizes). */
export function CartonPicker({
  cartons,
  value,
  onChange,
  language,
}: {
  cartons: CartonOption[];
  /** Key of the chosen carton; the first (default) carton when empty. */
  value?: string;
  onChange: (key: string) => void;
  language: Language;
}) {
  const copy = shippingText(language);
  const id = useId();
  if (!cartons.length) return null;
  const selected = cartons.find((carton) => carton.key === value) ?? cartons[0]!;
  const describe = (carton: CartonOption) =>
    fillText(copy.cartonLine, {
      dims: `${carton.lengthCm} × ${carton.widthCm} × ${carton.heightCm}`,
      pcs: carton.pcsPerCarton,
      cbm: cbmOf(carton).toFixed(3),
    });
  const name = (carton: CartonOption) => (carton.label && pickLocalized(carton.label, language)) || copy.standardCarton;

  if (cartons.length === 1) {
    return (
      <div className='mt-6 text-sm'>
        <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>{copy.carton}</p>
        <p className='mt-2'>
          <span className='font-medium'>{name(selected)}</span>
          <span className='text-ink-muted'> · {describe(selected)}</span>
        </p>
      </div>
    );
  }

  return (
    <fieldset className='mt-6'>
      <legend className='text-xs uppercase tracking-[0.16em] text-ink-muted'>{copy.carton}</legend>
      <p className='mt-1 text-xs leading-5 text-ink-muted'>{copy.cartonHint}</p>
      <div className='mt-3 space-y-2'>
        {cartons.map((carton) => {
          const checked = carton.key === selected.key;
          return (
            <label
              key={carton.key}
              className={`flex cursor-pointer items-start gap-3 border px-4 py-3 text-sm transition-colors ${
                checked ? 'border-forest bg-sand/40' : 'border-line hover:border-ink-muted'
              }`}
            >
              <input
                type='radio'
                name={`${id}-carton`}
                className='mt-0.5 h-4 w-4 accent-[#1f3d2b]'
                checked={checked}
                onChange={() => onChange(carton.key)}
              />
              <span className='min-w-0'>
                <span className='block font-medium'>{name(carton)}</span>
                <span className='block text-xs text-ink-muted'>
                  {describe(carton)}
                  {carton.grossWeightKg ? ` · ${carton.grossWeightKg} kg` : ''}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
