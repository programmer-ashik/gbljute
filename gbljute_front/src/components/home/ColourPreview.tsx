'use client';

import { useId, useState } from 'react';
import { homeInteractiveText, type ExampleColour } from '@/i18n/homeInteractive';
import { fillText } from '@/i18n/shipping';
import type { Language } from '@/types';

export interface PreviewColour {
  key: string;
  name: string;
  hex: string;
}

/** Shown when the catalogue has too few customizable colours; labelled as a preview, not an offer. */
const EXAMPLES: Array<{ key: ExampleColour; hex: string }> = [
  { key: 'natural', hex: '#c4a574' },
  { key: 'offWhite', hex: '#ece5d6' },
  { key: 'charcoal', hex: '#3b3a37' },
  { key: 'navy', hex: '#243449' },
  { key: 'forest', hex: '#1f3d2b' },
  { key: 'terracotta', hex: '#a65a3c' },
];

const HEX = /^#[0-9a-f]{6}$/i;

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Relative luminance (WCAG), to pick readable text on the bag. */
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const darken = (hex: string, amount: number) =>
  `#${channels(hex)
    .map((value) => Math.round(value * (1 - amount)).toString(16).padStart(2, '0'))
    .join('')}`;

/** Interactive preview: pick a colour and see it on a plain tote bag with a logo area. */
export function ColourPreview({ language, colours }: { language: Language; colours?: PreviewColour[] }) {
  const copy = homeInteractiveText(language).colour;
  const real = (colours ?? []).filter((colour) => HEX.test(colour.hex));
  const options: PreviewColour[] =
    real.length >= 3 ? real.slice(0, 8) : EXAMPLES.map((item) => ({ key: item.key, hex: item.hex, name: copy.names[item.key] }));
  const [selected, setSelected] = useState(options[0]?.key ?? '');
  const current = options.find((option) => option.key === selected) ?? options[0]!;
  const id = useId().replace(/:/g, '');
  const light = luminance(current.hex) > 0.35;
  const ink = light ? '#1a1a1a' : '#fbf9f5';
  const handle = darken(current.hex, 0.22);
  const transition = 'transition-[fill,stroke] duration-300 motion-reduce:transition-none';

  return (
    <div className='mx-auto w-full max-w-sm md:max-w-none'>
      <div className='rounded-xl bg-sand/60 px-6 pb-6 pt-8'>
        <svg viewBox='0 0 320 380' role='img' aria-label={fillText(copy.mockupAlt, { name: current.name })} className='mx-auto h-auto w-full max-w-[18rem]'>
          <defs>
            <pattern id={`${id}-weave`} width='6' height='6' patternUnits='userSpaceOnUse'>
              <path d='M0 1.5h6M0 4.5h6' stroke='#000' strokeOpacity='0.10' strokeWidth='1' />
              <path d='M1.5 0v6M4.5 0v6' stroke='#fff' strokeOpacity='0.10' strokeWidth='1' />
            </pattern>
            <linearGradient id={`${id}-shade`} x1='0' x2='1' y1='0' y2='0'>
              <stop offset='0' stopColor='#000' stopOpacity='0.16' />
              <stop offset='0.18' stopColor='#000' stopOpacity='0' />
              <stop offset='0.82' stopColor='#000' stopOpacity='0' />
              <stop offset='1' stopColor='#000' stopOpacity='0.16' />
            </linearGradient>
            <clipPath id={`${id}-body`}>
              <path d='M44 122h232l14 226a12 12 0 0 1-12 13H42a12 12 0 0 1-12-13z' />
            </clipPath>
          </defs>
          {/* Handles */}
          <path d='M98 130V96a62 62 0 0 1 124 0v34' fill='none' stroke={handle} strokeWidth='13' strokeLinecap='round' className={transition} />
          {/* Body with weave and side shading */}
          <g clipPath={`url(#${id}-body)`}>
            <rect x='0' y='110' width='320' height='270' fill={current.hex} className={transition} />
            <rect x='0' y='110' width='320' height='270' fill={`url(#${id}-weave)`} />
            <rect x='0' y='110' width='320' height='270' fill={`url(#${id}-shade)`} />
            <rect x='0' y='122' width='320' height='20' fill='#000' fillOpacity='0.08' />
          </g>
          <path d='M44 122h232l14 226a12 12 0 0 1-12 13H42a12 12 0 0 1-12-13z' fill='none' stroke={handle} strokeOpacity='0.5' strokeWidth='1.5' className={transition} />
          {/* Print area */}
          <rect x='100' y='196' width='120' height='92' rx='6' fill='none' stroke={ink} strokeOpacity='0.55' strokeWidth='1.5' strokeDasharray='6 5' />
          <text x='160' y='247' textAnchor='middle' fontSize='15' fontFamily='inherit' fill={ink} fillOpacity='0.8'>
            {copy.logo}
          </text>
        </svg>
      </div>

      <fieldset className='mt-5'>
        <legend className='sr-only'>{copy.group}</legend>
        <div className='flex flex-wrap gap-2'>
          {options.map((option) => (
            <label key={option.key} className='relative cursor-pointer' title={option.name}>
              <input
                type='radio'
                name={`${id}-colour`}
                value={option.key}
                checked={option.key === current.key}
                onChange={() => setSelected(option.key)}
                className='peer sr-only'
              />
              <span
                aria-hidden='true'
                className='block h-11 w-11 rounded-full border border-ink/20 shadow-[inset_0_0_0_3px_#fbf9f5] transition-shadow peer-checked:ring-2 peer-checked:ring-forest peer-checked:ring-offset-2 peer-checked:ring-offset-canvas peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-forest'
                style={{ backgroundColor: option.hex }}
              />
              <span className='sr-only'>{option.name}</span>
            </label>
          ))}
        </div>
        <p className='mt-3 text-sm font-medium text-ink' aria-live='polite'>
          {fillText(copy.selected, { name: current.name })}
        </p>
      </fieldset>
      <p className='mt-1 text-xs leading-relaxed text-ink-muted'>{copy.hint}</p>
    </div>
  );
}
