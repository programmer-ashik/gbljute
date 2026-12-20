import type { PriceRequestReply, ReplyLineValues } from '@/types';

export const usd = (value?: number) =>
  value === undefined ? '—' : `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
export const qty = (value: number) => value.toLocaleString('en-US');
export const shortDate = (value?: string) =>
  value ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value)) : '';
export const dateTime = (value: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value));

export const priceAt = (values: Pick<ReplyLineValues, 'prices'> | undefined, tier: number) =>
  values?.prices.find((p) => p.qty === tier)?.price;

export const hasCarton = (v?: ReplyLineValues) =>
  Boolean(v?.cartonLengthCm && v.cartonWidthCm && v.cartonHeightCm && v.pcsPerCarton);

/** "24 pcs · 60 × 40 × 50 cm · 0.0050 m³/pc" */
export const cartonText = (v?: ReplyLineValues) => {
  if (!v || !hasCarton(v)) return '';
  const cbm = (v.cartonLengthCm! * v.cartonWidthCm! * v.cartonHeightCm!) / 1_000_000;
  return `${v.pcsPerCarton} pcs · ${v.cartonLengthCm} × ${v.cartonWidthCm} × ${v.cartonHeightCm} cm${v.cartonGrossKg ? ` · ${v.cartonGrossKg} kg` : ''} · ${(cbm / v.pcsPerCarton!).toFixed(4)} m³/pc`;
};

export const isExpired = (v?: ReplyLineValues) =>
  Boolean(v?.validUntil && new Date(v.validUntil).getTime() < Date.now() - 86_400_000);

/** Latest round per factory. */
export const latestReplies = (replies: PriceRequestReply[]) => {
  const latest = new Map<string, PriceRequestReply>();
  for (const reply of replies) {
    const current = latest.get(reply.supplier);
    if (!current || reply.round > current.round) latest.set(reply.supplier, reply);
  }
  return latest;
};
