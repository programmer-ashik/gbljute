'use client';

import { useAppDispatch, useAppSelector } from '@/store';
import { openPreferences } from '@/store';
import { t } from '@/i18n/dictionary';

export function PrivacyPage() {
  const dispatch = useAppDispatch();
  const language = useAppSelector((state) => state.locale.language);
  const copy = t(language);

  return (
    <section className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-4xl font-semibold">{copy.footer.privacy}</h1>
      <p className="mt-6 text-sm leading-7 text-ink-muted">{copy.cookies.body}</p>
      <p className="mt-4 text-sm leading-7 text-ink-muted">{copy.product.shippingBody}</p>
      <button
        type="button"
        onClick={() => dispatch(openPreferences())}
        className="mt-8 text-sm underline"
      >
        {copy.footer.cookies}
      </button>
    </section>
  );
}
