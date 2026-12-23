export interface VolumeTier {
  minQty: number;
  maxQty: number | null;
  discountPct: number;
  unitPrice?: number | null;
}

export interface BoxPricing {
  unitsPerBox: number;
  extraDiscountPct: number;
}

export interface CustomizationSide {
  key: string;
  label: { en: string; es: string; nl?: string; de?: string; ar?: string };
  extraPrice: number;
}

type OptionLabel = { en: string; es?: string; nl?: string; de?: string; ar?: string };

/** One choice a buyer can pick (a colour, material or part). extraPrice null = no price rule. */
export interface CustomizationChoice {
  key: string;
  label: OptionLabel;
  hex?: string;
  extraPrice?: number | null;
}

export interface CustomizationPartOption {
  key: string;
  label: OptionLabel;
  choices: CustomizationChoice[];
}

export interface CustomizationOptions {
  enabled: boolean;
  moq: number;
  brandedSurcharge: number;
  sides: CustomizationSide[];
  /** Which preset the admin started from ("custom" when modules were ticked by hand). */
  preset?: "jute-bag" | "seagrass" | "jute-rug" | "custom";
  /** Modules open to buyers. Empty on products saved before modules existed: print only. */
  modules?: string[];
  colours?: CustomizationChoice[];
  materials?: CustomizationChoice[];
  parts?: CustomizationPartOption[];
  /** Print and finish methods from the shared list allowed on this product (empty = all active). */
  printOptionKeys?: string[];
  /** Size limits in cm for a buyer's own size. */
  sizeLimits?: { minCm?: number | null; maxCm?: number | null };
  /** Show a system price estimate for customized lines. Off = "Price on request". */
  estimateEnabled?: boolean;
}

export const DEFAULT_VOLUME_TIERS: VolumeTier[] = [
  { minQty: 1, maxQty: 49, discountPct: 0 },
  { minQty: 50, maxQty: 100, discountPct: 15 },
  { minQty: 101, maxQty: 500, discountPct: 25 },
  { minQty: 501, maxQty: null, discountPct: 35 },
];

export const DEFAULT_CUSTOMIZATION_SIDES: CustomizationSide[] = [
  {
    key: "front",
    label: { en: "Front", es: "Frente", nl: "Voorkant", de: "Vorderseite", ar: "الأمام" },
    extraPrice: 0.35,
  },
  {
    key: "back",
    label: { en: "Back", es: "Reverso", nl: "Achterkant", de: "Rückseite", ar: "الخلف" },
    extraPrice: 0.35,
  },
];

export const DEFAULT_BOX_PRICING: BoxPricing = {
  unitsPerBox: 150,
  extraDiscountPct: 2,
};

export const DEFAULT_CUSTOMIZATION: CustomizationOptions = {
  enabled: true,
  moq: 50,
  brandedSurcharge: 0,
  sides: DEFAULT_CUSTOMIZATION_SIDES,
};

export const roundMoney = (value: number): number => Math.round(value * 100) / 100;

export const sidesKey = (keys: string[] = []): string =>
  [...keys].map((item) => item.trim()).filter(Boolean).sort().join(",");

export const customizationSideExtra = (
  customization: CustomizationOptions | undefined,
  selectedKeys: string[] = [],
): number => {
  if (!customization?.sides?.length || selectedKeys.length === 0) return 0;
  const selected = new Set(selectedKeys);
  return customization.sides.reduce(
    (sum, side) => (selected.has(side.key) ? sum + (side.extraPrice || 0) : sum),
    0,
  );
};

export const tierForQuantity = (
  quantity: number,
  tiers: VolumeTier[] = DEFAULT_VOLUME_TIERS,
): VolumeTier => {
  const qty = Math.max(1, quantity);
  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty);
  return (
    sorted.find((tier) => qty >= tier.minQty && (tier.maxQty == null || qty <= tier.maxQty)) ??
    sorted[0] ??
    DEFAULT_VOLUME_TIERS[0]
  );
};

/** Unit price for one volume tier (a fixed tier price wins over the % discount). */
export const tierUnitPrice = (listPrice: number, tier: VolumeTier): number =>
  tier.unitPrice != null && tier.unitPrice > 0
    ? roundMoney(tier.unitPrice)
    : roundMoney(listPrice * (1 - (tier.discountPct || 0) / 100));

export const isFullBoxQuantity = (quantity: number, unitsPerBox: number): boolean =>
  unitsPerBox > 0 && quantity >= unitsPerBox && quantity % unitsPerBox === 0;

export const resolveUnitPrice = ({
  variantPrice,
  quantity,
  customized = false,
  selectedSides = [],
  volumeTiers = DEFAULT_VOLUME_TIERS,
  boxPricing = DEFAULT_BOX_PRICING,
  customization = DEFAULT_CUSTOMIZATION,
}: {
  variantPrice: number;
  quantity: number;
  customized?: boolean;
  selectedSides?: string[];
  volumeTiers?: VolumeTier[];
  boxPricing?: BoxPricing;
  customization?: CustomizationOptions;
}): {
  unitPrice: number;
  listPrice: number;
  tier: VolumeTier;
  appliedBoxDiscount: boolean;
  brandedSurcharge: number;
  sideExtra: number;
} => {
  const listPrice = roundMoney(variantPrice);
  const sideExtra =
    customized && customization.enabled
      ? customizationSideExtra(customization, selectedSides)
      : 0;
  const brandedSurcharge =
    customized && customization.enabled ? customization.brandedSurcharge ?? 0 : 0;
  const extras = brandedSurcharge + sideExtra;
  const tier = tierForQuantity(quantity, volumeTiers);
  const discountedBase = tierUnitPrice(listPrice, tier);
  let unitPrice = roundMoney(discountedBase + extras);
  const appliedBoxDiscount = isFullBoxQuantity(quantity, boxPricing.unitsPerBox);
  if (appliedBoxDiscount && boxPricing.extraDiscountPct > 0) {
    unitPrice = roundMoney(unitPrice * (1 - boxPricing.extraDiscountPct / 100));
  }
  return {
    unitPrice,
    listPrice,
    tier,
    appliedBoxDiscount,
    brandedSurcharge,
    sideExtra,
  };
};

export const bestBulkUnitPrice = (
  variantPrice: number,
  volumeTiers: VolumeTier[] = DEFAULT_VOLUME_TIERS,
): number => {
  const last = [...volumeTiers].sort((a, b) => a.minQty - b.minQty).at(-1);
  if (last?.unitPrice != null && last.unitPrice > 0) return roundMoney(last.unitPrice);
  return roundMoney(variantPrice * (1 - (last?.discountPct ?? 0) / 100));
};

export const enforceCustomizationMoq = (
  quantity: number,
  customized: boolean,
  customization: CustomizationOptions = DEFAULT_CUSTOMIZATION,
): number => {
  if (!customized || !customization.enabled) return Math.max(1, quantity);
  return Math.max(customization.moq || 1, quantity);
};
