import type { BuyerQuotationStatus, QuotationCopy } from '@/i18n/quotations';

const ROAD: BuyerQuotationStatus[] = ['new', 'in-review', 'quoted', 'negotiating', 'accepted', 'sample', 'order'];

/** Where the quotation stands on the way from request to order. */
export function StageBar({ status, copy }: { status: BuyerQuotationStatus; copy: QuotationCopy }) {
  const current = ROAD.indexOf(status);
  if (current < 0) return null;
  return (
    <ol aria-label={copy.progress} className="grid grid-cols-7 gap-1">
      {ROAD.map((step, index) => {
        const active = index === current;
        const done = index < current;
        return (
          <li key={step} aria-current={active ? 'step' : undefined} className="min-w-0">
            <span aria-hidden="true" className={`block h-1 ${active ? 'bg-forest' : done ? 'bg-sage' : 'bg-line'}`} />
            <span className={`mt-2 hidden truncate text-[11px] uppercase tracking-[0.12em] sm:block ${active ? 'font-semibold text-ink' : 'text-ink-muted'}`}>
              {copy.status[step]}
            </span>
            {/* Small screens show the bar alone; the status name sits next to the page title. */}
            <span className="sr-only sm:hidden">{copy.status[step]}</span>
          </li>
        );
      })}
    </ol>
  );
}
