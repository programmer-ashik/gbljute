import type { PreferredLanguage } from './user.types';

export type ProductSize = 'S' | 'M' | 'L' | 'XL' | 'ONE';

export interface ProductVariant {
  itemCode?: string;
  slug?: string;
  size: ProductSize;
  sizeName?: LocalizedText;
  color: string;
  colorName?: LocalizedText;
  colorHex?: string;
  weight?: number;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  dimensions?: string;
  title?: LocalizedText;
  description?: LocalizedText;
  specifications?: LocalizedText;
  manufacturer?: LocalizedText;
  materials?: LocalizedText;
  stock: number;
  price: number;
  sku: string;
  images?: Array<string | ProductImage>;
  isPrimary?: boolean;
  attributes?: Record<string, string>;
}

export interface ColorGallery {
  color: string;
  images: ProductImage[];
}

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
  label: LocalizedText;
  extraPrice: number;
}

export type CustomizationModule =
  | 'size' | 'colour' | 'material' | 'parts' | 'print' | 'template' | 'attachment' | 'requirement' | 'proposal';
export type CustomizationPreset = 'jute-bag' | 'seagrass' | 'jute-rug' | 'custom';

/** One choice buyers can pick. extraPrice null: no price rule (price on request). */
export interface CustomizationChoice {
  key: string;
  label: Partial<LocalizedText> & { en: string };
  hex?: string;
  extraPrice?: number | null;
}

export interface CustomizationPartOption {
  key: string;
  label: Partial<LocalizedText> & { en: string };
  choices: CustomizationChoice[];
}

export interface ProductCustomization {
  enabled: boolean;
  moq: number;
  brandedSurcharge: number;
  sides?: CustomizationSide[];
  preset?: CustomizationPreset;
  modules?: CustomizationModule[];
  colours?: CustomizationChoice[];
  materials?: CustomizationChoice[];
  parts?: CustomizationPartOption[];
  printOptionKeys?: string[];
  sizeLimits?: { minCm?: number | null; maxCm?: number | null };
  estimateEnabled?: boolean;
}

export interface ProductTranslation {
  name: string;
  description: string;
  specifications?: string;
  manufacturer?: string;
  materials?: string;
}

export interface LocalizedText {
  en: string;
  es: string;
  nl?: string;
  de?: string;
  ar?: string;
}

export interface ProductImage {
  url: string;
  altText: LocalizedText;
  color?: string;
}

export interface ProductSeo {
  metaTitle: LocalizedText;
  metaDescription: LocalizedText;
  keywords: string[];
  canonicalUrl?: string;
}

export type ProductRef = string | { _id: string; name?: string; slug?: string };

export type ProductShape = 'round' | 'box' | 'bag' | 'flat';

export interface Product {
  _id: string;
  translationPending?: boolean;
  name: string;
  slug: string;
  slugPath?: string;
  description: string;
  sku?: string;
  itemCode?: string;
  isCustomizable?: boolean;
  customizationTemplate?: string | null;
  unitType?: 'piece' | 'set' | 'dozen';
  setContents?: SetContents | null;
  cbmPerUnit?: number;
  dimensions?: string;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  weight?: number;
  primaryMeasure?: 'size' | 'weight';
  boxSize?: { length: number; width: number; height: number };
  unitsPerBox?: number;
  /** Cartons the buyer can choose from; the default first. */
  cartonOptions?: CartonOption[];
  containerCapacity?: { twentyFoot: number; fortyFoot: number };
  isB2B?: boolean;
  isB2C?: boolean;
  minimumOrderQty?: number;
  hsCode?: string;
  /** Fabric weight in g/m² (jute and cotton fabrics); empty for seagrass, rugs etc. */
  gsm?: number;
  /** round, box, bag or flat; empty/null = from the category. */
  shape?: ProductShape | null;
  countryOfOrigin?: string;
  category: ProductRef;
  lifecycle?: "draft" | "published" | "archived";
  secondaryCategoryIds?: string[];
  subcategory?: ProductRef | null;
  categoryName?: string;
  categorySlug?: string;
  localizedName?: string;
  basePrice: number;
  discountPrice?: number;
  stock: number;
  variants: ProductVariant[];
  images: Array<string | ProductImage>;
  colorGalleries?: ColorGallery[];
  volumeTiers?: VolumeTier[];
  boxPricing?: BoxPricing;
  customization?: ProductCustomization;
  seo?: ProductSeo;
  specifications?: LocalizedText;
  manufacturer?: LocalizedText;
  materials?: LocalizedText;
  variantFieldDefs?: Array<{
    key: string;
    label: string;
    type: 'text' | 'number' | 'textarea' | 'select';
    placeholder?: string;
    options?: string[];
    source?: 'category' | 'custom';
  }>;
  variantAttributes?: Record<string, string>;
  averageRating: number;
  totalReviews: number;
  isActive: boolean;
  isFeatured: boolean;
  translations: {
    title?: LocalizedText;
    description?: LocalizedText;
    seoTitle?: LocalizedText;
    en?: ProductTranslation;
    es?: ProductTranslation;
    nl?: ProductTranslation;
    de?: ProductTranslation;
    ar?: ProductTranslation;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ProductsQueryParams {
  page?: number;
  limit?: number;
  category?: string;
  subcategory?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  isActive?: boolean;
  includeInactive?: boolean;
  lang?: PreferredLanguage;
}

export interface SearchProductsQueryParams extends ProductsQueryParams {
  search: string;
}

export interface CreateProductRequest {
  name: string;
  slug?: string;
  description?: string;
  sku?: string;
  itemCode?: string;
  isCustomizable?: boolean;
  customizationTemplate?: string | null;
  unitType?: 'piece' | 'set' | 'dozen';
  setContents?: SetContents | null;
  cbmPerUnit?: number;
  dimensions?: string;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  weight?: number;
  primaryMeasure?: 'size' | 'weight';
  boxSize?: { length: number; width: number; height: number };
  unitsPerBox?: number;
  /** Cartons the buyer can choose from; the default first. */
  cartonOptions?: CartonOption[];
  isB2B?: boolean;
  isB2C?: boolean;
  minimumOrderQty?: number;
  hsCode?: string;
  /** Fabric weight in g/m² (jute and cotton fabrics); empty for seagrass, rugs etc. */
  gsm?: number;
  /** round, box, bag or flat; empty/null = from the category. */
  shape?: ProductShape | null;
  countryOfOrigin?: string;
  category: string;
  subcategory?: string | null;
  categoryId?: string;
  lifecycle?: "draft" | "published" | "archived";
  secondaryCategoryIds?: string[];
  subCategoryId?: string | null;
  basePrice: number;
  discountPrice?: number | null;
  stock?: number;
  variants?: ProductVariant[];
  images: Array<string | { url: string; altText?: Partial<LocalizedText>; publicId?: string; color?: string }>;
  colorGalleries?: ColorGallery[];
  volumeTiers?: VolumeTier[];
  boxPricing?: BoxPricing;
  customization?: Partial<ProductCustomization>;
  translations?: {
    title?: Partial<LocalizedText>;
    description?: Partial<LocalizedText>;
    seoTitle?: Partial<LocalizedText>;
    en?: { name: string; description?: string; specifications?: string; manufacturer?: string; materials?: string };
    es?: { name: string; description?: string; specifications?: string; manufacturer?: string; materials?: string };
    nl?: { name?: string; description?: string; specifications?: string; manufacturer?: string; materials?: string };
    de?: { name?: string; description?: string; specifications?: string; manufacturer?: string; materials?: string };
    ar?: { name?: string; description?: string; specifications?: string; manufacturer?: string; materials?: string };
  };
  sourceLanguage?: PreferredLanguage;
  title?: LocalizedText;
  seo?: {
    metaTitle?: Partial<LocalizedText>;
    metaDescription?: Partial<LocalizedText>;
    keywords?: string[];
    canonicalUrl?: string;
  };
  specifications?: Partial<LocalizedText>;
  manufacturer?: Partial<LocalizedText>;
  materials?: Partial<LocalizedText>;
  variantFieldDefs?: Array<{
    key: string;
    label: string;
    type: 'text' | 'number' | 'textarea' | 'select';
    placeholder?: string;
    options?: string[];
    source?: 'category' | 'custom';
  }>;
  variantAttributes?: Record<string, string>;
  isFeatured?: boolean;
  isActive?: boolean;
}

export interface UpdateProductRequest extends Partial<CreateProductRequest> {}

export type SetPieceName = 'large' | 'medium' | 'small' | 'extraSmall' | 'piece' | 'custom';

/** One kind of piece in a set: name, how many, size (cm) and optional weight (kg). */
export interface SetPiece {
  name: SetPieceName;
  label?: string;
  quantity: number;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  weightKg?: number;
}

/** What one set contains; prices, MOQ and cartons stay per set. */
export interface SetContents {
  nested: boolean;
  pieces: SetPiece[];
}

/** A carton the product ships in. Buyers pick one; they cannot enter their own size. */
export interface CartonOption {
  key: string;
  label?: { en?: string; es?: string; nl?: string; de?: string; ar?: string };
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  pcsPerCarton: number;
  grossWeightKg?: number | null;
  isDefault?: boolean;
}
