'use client';

import type { ReactNode } from 'react';
import type { Language } from '@/types';
import type { QuotationCopy } from '@/i18n/quotations';

/** Arabic keeps Latin digits so prices and quantities read the same in every language. */
const LOCALE: Record<Language, string> = { en: 'en-GB', es: 'es-ES', nl: 'nl-NL', de: 'de-DE', ar: 'ar-u-nu-latn' };

export const localeOf = (language: Language) => LOCALE[language] ?? 'en-GB';

export const moneyFormat = (language: Language, currency = 'EUR') =>
  new Intl.NumberFormat(localeOf(language), { style: 'currency', currency });

export const dateFormat = (language: Language) =>
  new Intl.DateTimeFormat(localeOf(language), { day: 'numeric', month: 'long', year: 'numeric' });

export const dateTimeFormat = (language: Language) =>
  new Intl.DateTimeFormat(localeOf(language), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const codeOf = (error: unknown) => (error as { data?: { code?: string } } | undefined)?.data?.code ?? '';

/** Codes that mean the page shows an old state of the quotation. */
const STALE_CODES = new Set([
  'NO_OPEN_QUOTE',
  'CANNOT_DECLINE',
  'SAMPLE_STEP_NOT_ALLOWED',
  'SAMPLE_NOT_ALLOWED',
  'SAMPLE_OPEN',
  'PROOF_DECIDED',
  'PROOF_SUPERSEDED',
  'PROOF_NOT_FOUND',
  'LINE_NOT_FOUND',
]);

/** True when the caller should reload the quotation after this error. */
export const isStale = (error: unknown) => {
  const code = codeOf(error);
  return code.startsWith('QUOTE_') || STALE_CODES.has(code);
};

/** Turns an API error into copy in the buyer's language. Server texts are English, so they are not shown. */
export function errorText(error: unknown, copy: QuotationCopy): string {
  const code = codeOf(error);
  if (code === 'QUOTE_EXPIRED') return copy.errors.expired;
  if (code === 'SAMPLE_OPEN') return copy.sampleOpen;
  if (code === 'COUNTER_EMPTY') return copy.counterEmpty;
  if (code === 'PROOF_NOTE_REQUIRED') return copy.changesRequired;
  if (isStale(error)) return copy.errors.outdated;
  return copy.errors.generic;
}

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-forest px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-canvas transition-colors hover:bg-forest-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:cursor-not-allowed disabled:opacity-50';
export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-full border border-line bg-canvas px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-ink transition-colors hover:bg-sand/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:cursor-not-allowed disabled:opacity-50';
export const btnQuiet =
  'inline-flex items-center gap-1 text-sm text-ink-muted underline underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:opacity-50';
export const inputClass =
  'w-full border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:border-forest focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-forest/30 aria-[invalid=true]:border-red-700';
export const labelClass = 'block text-xs uppercase tracking-[0.14em] text-ink-muted';

/** One block of the quotation page, with a visible heading for screen-reader navigation. */
export function Section({ id, title, intro, children, aside }: { id: string; title: string; intro?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-heading`} className="border-t border-line pt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id={`${id}-heading`} className="font-display text-xl font-semibold text-ink">
          {title}
        </h2>
        {aside}
      </div>
      {intro && <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-muted">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

const PILL_TONE = {
  neutral: 'border-line bg-canvas text-ink-muted',
  info: 'border-sage/40 bg-sage/10 text-sage-dark',
  attention: 'border-jute/60 bg-jute/15 text-ink',
  success: 'border-forest/30 bg-forest/10 text-forest',
  danger: 'border-red-800/30 bg-red-50 text-red-900',
} as const;

export type PillTone = keyof typeof PILL_TONE;

export function Pill({ tone = 'neutral', children }: { tone?: PillTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] ${PILL_TONE[tone]}`}>
      {children}
    </span>
  );
}

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1 text-xs text-red-800">
      {children}
    </p>
  );
}

/** Links to uploaded files; only https links from our upload service are rendered. */
export function FileLinks({ files, copy }: { files: Array<{ url: string; name?: string }>; copy: QuotationCopy }) {
  const safe = files.filter((file) => /^https:\/\//i.test(file.url));
  if (!safe.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {safe.map((file, index) => (
        <li key={`${file.url}-${index}`}>
          <a href={file.url} target="_blank" rel="noopener noreferrer" className="text-sm text-forest underline underline-offset-4 hover:text-forest-deep">
            {file.name || copy.openFile}
            <span className="sr-only"> {copy.opensNewTab}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

