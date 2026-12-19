import type { Language, QuoteDraftItem } from '@/types';
import { customizeText } from '@/i18n/customize';

/** "Customized" and "Price on request" tags for a BOQ line. */
export function CustomLineBadges({ item, language }: { item: QuoteDraftItem; language: Language }) {
  const copy = customizeText(language);
  const customized = item.customizedModules?.some((key) => key !== 'proposal');
  if (!customized && !item.priceOnRequest) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1.5">
      {customized ? (
        <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-ink">{copy.customized}</span>
      ) : null}
      {item.priceOnRequest ? (
        <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-ink-muted">
          {copy.linePriceOnRequest}
        </span>
      ) : null}
    </span>
  );
}
