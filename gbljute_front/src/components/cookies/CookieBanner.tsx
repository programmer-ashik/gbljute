'use client';

import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/store';
import {
  acceptAll,
  closePreferences,
  openPreferences,
  rejectNonEssential,
  savePreferences,
} from '@/store';
import { t } from '@/i18n/dictionary';

export function CookieBanner() {
  const dispatch = useAppDispatch();
  const language = useAppSelector((state) => state.locale.language);
  const consent = useAppSelector((state) => state.consent.value);
  const preferencesOpen = useAppSelector((state) => state.consent.preferencesOpen);
  const copy = t(language).cookies;
  const [analytics, setAnalytics] = useState(consent?.analytics ?? false);
  const [marketing, setMarketing] = useState(consent?.marketing ?? false);

  useEffect(() => {
    setAnalytics(consent?.analytics ?? false);
    setMarketing(consent?.marketing ?? false);
  }, [consent]);

  const showBanner = !consent;

  return (
    <>
      {showBanner ? (
        <div className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4 sm:px-6">
          <div className="mx-auto flex max-w-4xl flex-col gap-4 rounded-2xl border border-line bg-canvas/95 p-5 shadow-[0_16px_60px_rgba(26,26,26,0.12)] backdrop-blur md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <p className="font-display text-sm font-semibold tracking-wide text-ink">
                {copy.title}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{copy.body}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => dispatch(rejectNonEssential())}
                className="rounded-full border border-ink px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink hover:bg-sand"
              >
                {copy.reject}
              </button>
              <button
                type="button"
                onClick={() => dispatch(openPreferences())}
                className="rounded-full border border-line px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted hover:border-ink"
              >
                {copy.manage}
              </button>
              <button
                type="button"
                onClick={() => dispatch(acceptAll())}
                className="rounded-full bg-ink px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-canvas hover:bg-ink/90"
              >
                {copy.accept}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {preferencesOpen ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 px-4">
          <div className="w-full max-w-lg rounded-2xl bg-canvas p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-xl font-semibold">{copy.manage}</h2>
              <button
                type="button"
                onClick={() => dispatch(closePreferences())}
                className="text-sm text-ink-muted hover:text-ink"
              >
                ✕
              </button>
            </div>
            <div className="mt-6 space-y-5">
              <PreferenceRow
                title={copy.necessary}
                hint={copy.necessaryHint}
                enabled
                locked
                alwaysOn={copy.alwaysOn}
              />
              <PreferenceRow
                title={copy.analytics}
                hint={copy.analyticsHint}
                enabled={analytics}
                onChange={setAnalytics}
              />
              <PreferenceRow
                title={copy.marketing}
                hint={copy.marketingHint}
                enabled={marketing}
                onChange={setMarketing}
              />
            </div>
            <button
              type="button"
              onClick={() => dispatch(savePreferences({ analytics, marketing }))}
              className="mt-6 w-full rounded-full bg-ink py-3 text-xs font-semibold uppercase tracking-[0.16em] text-canvas"
            >
              {copy.save}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function PreferenceRow({
  title,
  hint,
  enabled,
  onChange,
  locked,
  alwaysOn,
}: {
  title: string;
  hint: string;
  enabled: boolean;
  onChange?: (value: boolean) => void;
  locked?: boolean;
  alwaysOn?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
      <div>
        <p className="text-sm font-medium text-ink">{title}</p>
        <p className="mt-1 text-sm text-ink-muted">{hint}</p>
      </div>
      {locked ? (
        <span className="shrink-0 rounded-full bg-sand px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          {alwaysOn}
        </span>
      ) : (
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => onChange?.(!enabled)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition ${
            enabled ? 'bg-sage' : 'bg-line'
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
              enabled ? 'left-5' : 'left-0.5'
            }`}
          />
        </button>
      )}
    </div>
  );
}
