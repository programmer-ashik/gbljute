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
/** Demo tote: cutout photo, body mask and weave shading (public/images/home). */
const BAG = '/images/home/demo-tote';

/** Interactive preview: pick a colour and see it on our jute tote with a logo area. */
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

  return (
    <div className='mx-auto w-full max-w-sm md:max-w-none'>
      <div className='rounded-xl bg-sand/60 px-6 pb-6 pt-8'>
        {/* Our natural jute tote, cut out once from its product photo: the body takes the chosen
            colour, the weave shading is multiplied back on top, the cotton handles stay natural. */}
        <div
          role='img'
          aria-label={fillText(copy.mockupAlt, { name: current.name })}
          className='relative isolate mx-auto aspect-[368/673] w-full max-w-[15rem]'
        >
          <img src={`${BAG}.webp`} alt='' className='absolute inset-0 h-full w-full' draggable={false} />
          <div
            aria-hidden='true'
            className='absolute inset-0 transition-colors duration-300 motion-reduce:transition-none'
            style={{
              backgroundColor: current.hex,
              maskImage: `url(${BAG}-mask.png)`,
              WebkitMaskImage: `url(${BAG}-mask.png)`,
              maskSize: '100% 100%',
              WebkitMaskSize: '100% 100%',
            }}
          />
          <img src={`${BAG}-shade.webp`} alt='' className='absolute inset-0 h-full w-full mix-blend-multiply' draggable={false} />
          {/* Print area */}
          <div
            aria-hidden='true'
            className='absolute left-[27%] top-[60%] flex h-[20%] w-[46%] items-center justify-center rounded-md border-[1.5px] border-dashed text-sm'
            style={{ borderColor: `${ink}8c`, color: `${ink}cc` }}
          >
            {copy.logo}
          </div>
        </div>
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
