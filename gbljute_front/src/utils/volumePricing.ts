import type { Product } from '@/types';

export const BOX_UNITS = 150;
export const BOX_EXTRA_DISCOUNT = 0.02;

export type VolumeTier = {
  min: number;
  max: number | null;
  discountPct: number;
  unitPrice?: number | null;
};

export const VOLUME_TIERS: VolumeTier[] = [
  { min: 1, max: 49, discountPct: 0 },
  { min: 50, max: 100, discountPct: 15 },
  { min: 101, max: 500, discountPct: 25 },
  { min: 501, max: null, discountPct: 35 },
];

export function productVolumeTiers(product?: Product): VolumeTier[] {
  if (!Array.isArray(product?.volumeTiers)) return VOLUME_TIERS;
  const tiers = product.volumeTiers.filter((tier) =>
    tier && Number.isFinite(tier.minQty) && tier.minQty > 0,
  ).map((tier) => ({
    min: tier.minQty,
    max: Number.isFinite(tier.maxQty) && tier.maxQty! >= tier.minQty ? tier.maxQty : null,
    discountPct: Number.isFinite(tier.discountPct) ? tier.discountPct : 0,
    unitPrice: typeof tier.unitPrice === 'number' && Number.isFinite(tier.unitPrice)
      ? tier.unitPrice : null,
  }));
  return tiers.length ? tiers : VOLUME_TIERS;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function tierForQuantity(quantity: number, tiers: VolumeTier[] = VOLUME_TIERS): VolumeTier {
  const qty = Math.max(1, quantity);
  const sorted = [...tiers].sort((a, b) => a.min - b.min);
  const match = sorted.find((tier) => qty >= tier.min && (tier.max == null || qty <= tier.max));
  return match ?? sorted[0] ?? { min: 1, max: 49, discountPct: 0 };
}

export function formatTierRange(
  tier: VolumeTier,
  locale: string,
  unitsLabel: string,
): string {
  const fmt = (value: number) => value.toLocaleString(locale);
  if (tier.max == null) return `${fmt(tier.min)}+ ${unitsLabel}`;
  return `${fmt(tier.min)}–${fmt(tier.max)} ${unitsLabel}`;
}

export function isFullBoxQuantity(quantity: number, unitsPerBox = BOX_UNITS): boolean {
  return unitsPerBox > 0 && quantity >= unitsPerBox && quantity % unitsPerBox === 0;
}

export function unitPriceForQuantity(
  baseUnit: number,
  quantity: number,
  applyBoxBonus = true,
  options?: {
    tiers?: VolumeTier[];
    boxUnits?: number;
    boxExtra?: number;
    surcharge?: number;
  },
): number {
  const tiers = options?.tiers ?? VOLUME_TIERS;
  const surcharge = options?.surcharge ?? 0;
  const tier = tierForQuantity(quantity, tiers);
  const discountedBase =
    tier.unitPrice != null && tier.unitPrice > 0
      ? roundMoney(tier.unitPrice)
      : roundMoney(baseUnit * (1 - tier.discountPct / 100));
  let price = roundMoney(discountedBase + surcharge);
  const boxUnits = options?.boxUnits ?? BOX_UNITS;
  const boxExtra = options?.boxExtra ?? BOX_EXTRA_DISCOUNT;
  if (applyBoxBonus && isFullBoxQuantity(quantity, boxUnits)) {
    price = roundMoney(price * (1 - boxExtra));
  }
  return price;
}

export function bestBulkUnitPrice(baseUnit: number, tiers: VolumeTier[] = VOLUME_TIERS): number {
  const last = [...tiers].sort((a, b) => a.min - b.min).at(-1) ?? VOLUME_TIERS.at(-1)!;
  if (last.unitPrice != null && last.unitPrice > 0) return roundMoney(last.unitPrice);
  return roundMoney(baseUnit * (1 - last.discountPct / 100));
}

export function customizationSideExtra(
  product: Product | undefined,
  selectedKeys: string[],
): number {
  if (!product?.customization?.sides?.length || selectedKeys.length === 0) return 0;
  const selected = new Set(selectedKeys);
  return product.customization.sides.reduce(
    (sum, side) => (selected.has(side.key) ? sum + (side.extraPrice || 0) : sum),
    0,
  );
}
