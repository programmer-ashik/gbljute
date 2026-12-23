'use client';

import Link from 'next/link';
import { useAppSelector } from '@/store';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import type { PriceState } from '@/hooks/usePricedProducts';
import { tradeText } from '@/i18n/trade';

/**
 * Shown where a price would be when the viewer may not see it.
 * `inline` fits a product card line; `block` explains the next step on detail, cart and checkout.
 */
export function PriceNotice({ state, variant = 'inline', className = '' }: { state: PriceState; variant?: 'inline' | 'block'; className?: string }) {
  const language = useAppSelector((s) => s.locale.language);
  const copy = tradeText(language);
  const { reason } = usePriceAccess();

  if (state === 'shown') return null;
  if (state === 'loading') {
    return <span className={`inline-block h-4 w-24 animate-pulse rounded bg-sand ${className}`} aria-hidden />;
  }
  if (state === 'onRequest') {
    return <span className={`text-sm text-ink-muted ${className}`}>{copy.priceOnRequest}</span>;
  }

  if (variant === 'inline') {
    if (reason === 'pending') return <span className={`text-sm text-ink-muted ${className}`}>{copy.pending}</span>;
    if (reason === 'rejected') return <span className={`text-sm text-ink-muted ${className}`}>{copy.priceOnRequest}</span>;
    return (
      <Link href="/register" className={`text-sm text-forest underline underline-offset-4 hover:text-forest-deep ${className}`}>
        {copy.registerToSee}
      </Link>
    );
  }

  const title = reason === 'pending' ? copy.pending : reason === 'rejected' ? copy.rejected : copy.lockedTitle;
  const body = reason === 'pending' ? copy.pendingLong : reason === 'rejected' ? copy.rejectedLong : copy.reviewNote;
  return (
    <div role="status" className={`rounded-lg border border-line bg-sand/40 p-5 ${className}`}>
      <p className="font-medium text-ink">{title}</p>
      <p className="mt-1 text-sm text-ink-muted">{body}</p>
      {reason === 'guest' && (
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/register" className="rounded-full bg-forest px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-canvas hover:bg-forest-deep">
            {copy.registerToSee}
          </Link>
          <Link href="/login" className="rounded-full border border-ink/20 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink hover:border-ink">
            {copy.signInToSee}
          </Link>
        </div>
      )}
    </div>
  );
}
