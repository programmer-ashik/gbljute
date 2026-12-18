import type { ISetContents } from "../models/product.model.js";
import type { SupportedLocale } from "../constants/locales.js";
import type { Translatable } from "../utils/language.util.js";
import type { BoxPricing, VolumeTier } from "../utils/pricing.js";

export type CatalogLocalized = Partial<Record<SupportedLocale, string>>;

export interface CatalogCategoryRef {
  id: string;
  slug: string;
  name: string;
}

export interface CatalogPriceTier {
  minQty: number;
  maxQty: number | null;
  discountPct: number;
  unitPrice: number;
}

/**
 * Buyer-safe catalogue item. This is an explicit allow-list: nothing outside
 * these fields (stock levels, internal notes, future cost/margin fields) can
 * leak through the public catalogue API.
 */
export interface CatalogItem {
  id: string;
  slug: string;
  slugPath: string;
  itemCode: string;
  name: string;
  description: string;
  category: CatalogCategoryRef | null;
  subcategory: CatalogCategoryRef | null;
  image: string;
  images: string[];
  unitType: string;
  /** "Set of 3: 1 × Large 40 × 40 × 35 cm, …" in the catalogue language; empty if not a set. */
  setSummary: string;
  dimensions: string[];
  weight: number | null;
  gsm: number | null;
  materials: string;
  specifications: string;
  colors: Array<{ name: string; hex?: string }>;
  moq: number;
  leadTimeDays: number | null;
  hsCode: string;
  countryOfOrigin: string;
  careInstructions: string;
  packaging: {
    unitsPerBox: number;
    cartonCm: { length: number; width: number; height: number } | null;
    cbmPerUnit: number;
    cbmPerCarton: number;
    notes: string;
    containerCapacity: { twentyFoot: number; fortyFoot: number };
  };
  price: {
    currency: "EUR";
    basePrice: number;
    unitPrice: number;
    onSale: boolean;
    tiers: CatalogPriceTier[];
  };
  isCustomizable: boolean;
  isNewArrival: boolean;
  updatedAt: string;
}

export interface CatalogSourceVariant {
  size?: string;
  color?: string;
  colorName?: CatalogLocalized;
  colorHex?: string;
  weight?: number;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  dimensions?: string;
  isPrimary?: boolean;
  images?: Array<string | { url?: string }>;
}

/** Shape of a lean, populated product document as the catalogue reads it. */
export interface CatalogSourceProduct extends Translatable {
  _id: unknown;
  name: string;
  description?: string;
  slug?: string;
  slugPath?: string;
  itemCode?: string;
  sku?: string;
  hsCode?: string;
  countryOfOrigin?: string;
  unitType?: string;
  setContents?: ISetContents | null;
  basePrice: number;
  discountPrice?: number;
  images?: Array<string | { url?: string }>;
  variants?: CatalogSourceVariant[];
  volumeTiers?: VolumeTier[];
  boxPricing?: BoxPricing;
  boxSize?: { length?: number; width?: number; height?: number };
  unitsPerBox?: number;
  cbmPerUnit?: number;
  containerCapacity?: { twentyFoot?: number; fortyFoot?: number };
  minimumOrderQty?: number;
  isCustomizable?: boolean;
  isNewArrival?: boolean;
  gsm?: number;
  leadTimeDays?: number;
  materials?: CatalogLocalized;
  specifications?: CatalogLocalized;
  packagingNotes?: CatalogLocalized;
  careInstructions?: CatalogLocalized;
  category?: unknown;
  subcategory?: unknown;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface CatalogBranding {
  companyName: string;
  logoUrl: string;
  website: string;
  email: string;
  phone: string;
  address: string;
}

export interface CatalogBookSection {
  category: CatalogCategoryRef & { image?: string };
  items: CatalogItem[];
}

export interface CatalogBook {
  category: CatalogCategoryRef | null;
  language: SupportedLocale;
  generatedAt: string;
  totalItems: number;
  truncated: boolean;
  branding: CatalogBranding;
  sections: CatalogBookSection[];
}

export interface CatalogCategorySummary {
  id: string;
  slug: string;
  name: string;
  image?: string;
  count: number;
  children: Array<{ id: string; slug: string; name: string; count: number }>;
}
