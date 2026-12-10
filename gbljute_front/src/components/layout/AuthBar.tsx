'use client';

import Link from 'next/link';
import { useAppDispatch, useAppSelector } from '@/store';
import { setLanguage } from '@/store';
import { useGetCmsContentQuery } from '@/services/api';
import { t } from '@/i18n/dictionary';
import {
  LOCALE_LABELS,
  LOCALE_NAMES,
  resolveActiveLocales,
  SUPPORTED_LOCALES,
  type AppLocale,
} from '@/i18n/locales';

export function AuthBar() {
  const dispatch = useAppDispatch();
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);
  const { data: cmsData } = useGetCmsContentQuery({ lang: language });
  const activeLocales = resolveActiveLocales(
    cmsData?.data?.activeLanguages?.length
      ? cmsData.data.activeLanguages
      : SUPPORTED_LOCALES,
  );
  const selected = activeLocales.includes(language as AppLocale)
    ? language
    : activeLocales[0];

  return (
    <div className="border-b border-line bg-canvas">
      <div className="mx-auto flex max-w-md items-center justify-between px-6 py-4">
        <Link href="/" className="font-display text-lg font-semibold tracking-tight text-ink">
          {copy.brand}
        </Link>
        <label className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-ink-muted">
          <span className="sr-only">Language</span>
          <select
            value={selected}
            onChange={(event) => {
              dispatch(setLanguage(event.target.value as AppLocale));
            }}
            className="border border-line bg-canvas px-2 py-1 text-[11px] uppercase tracking-[0.14em] text-ink"
          >
            {activeLocales.map((code) => (
              <option key={code} value={code}>
                {LOCALE_LABELS[code]} — {LOCALE_NAMES[code]}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
