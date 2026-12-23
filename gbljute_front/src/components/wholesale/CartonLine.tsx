import { fillText, shippingText } from '@/i18n/shipping';
import { cartonCbm, lineCartons } from '@/utils/cbm';
import { pickLocalized } from '@/utils/productDisplay';
import type { Language, QuoteDraftItem } from '@/types';

/** "12 × Export carton · 60 × 40 × 50 cm · 50 per carton" for a quotation line. */
export function CartonLine({ item, language }: { item: QuoteDraftItem; language: Language }) {
  const box = item.boxSize;
  if (!box || cartonCbm(box) <= 0 || !item.unitsPerBox) return null;
  const copy = shippingText(language);
  const name = (item.cartonLabel && pickLocalized(item.cartonLabel, language)) || copy.standardCarton;
  const detail = fillText(copy.cartonLine, {
    dims: `${box.length} × ${box.width} × ${box.height}`,
    pcs: item.unitsPerBox,
    cbm: cartonCbm(box).toFixed(3),
  });
  return (
    <p className="text-xs text-ink-muted">
      {fillText(copy.cartonsOf, { n: lineCartons(item), carton: name })} · {detail}
    </p>
  );
}
