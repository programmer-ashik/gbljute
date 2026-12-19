import { reservedSkuKeys } from "../utils/sku-identity.js";
import { isPlaceholderSize } from "../utils/product-shape.js";
import { CUSTOMIZATION_MODULES, CUSTOMIZATION_PRESETS } from "../constants/customization.js";
import mongoose, { Schema, Document, Model } from "mongoose";
import { Category } from "./category.model.js";
import {
  RESERVED_PRODUCT_SLUGS,
  buildProductLeafSlug,
  buildProductSlugPath,
  shortSlugHash,
  slugify,
  variantDimensionSlug,
} from "../utils/slug.js";
import {
  DEFAULT_BOX_PRICING,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_VOLUME_TIERS,
  type BoxPricing,
  type CustomizationOptions,
  type VolumeTier,
} from "../utils/pricing.js";
import {
  emptyLocaleMap,
  type LocaleMap,
  type SupportedLocale,
} from "../constants/locales.js";

export const PRODUCT_SHAPES = ["round", "box", "bag", "flat"] as const;
export type ProductShape = (typeof PRODUCT_SHAPES)[number];

export type ProductSize = "S" | "M" | "L" | "XL" | "ONE";
export type ProductUnitType = "piece" | "set" | "dozen";

/** Fixed piece names the storefront translates; "custom" uses the admin's own label. */
export const SET_PIECE_NAMES = ["large", "medium", "small", "extraSmall", "piece", "custom"] as const;
export type SetPieceName = (typeof SET_PIECE_NAMES)[number];

/** One kind of piece in a set, e.g. "Large · 1 · 40×40×35 cm". */
/** One export carton for a product: outer size, pieces inside and gross weight. */
export interface ICartonOption {
  key: string;
  label?: { en?: string; es?: string; nl?: string; de?: string; ar?: string };
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  pcsPerCarton: number;
  grossWeightKg?: number | null;
  isDefault?: boolean;
}

export interface ISetPiece {
  name: SetPieceName;
  /** Admin's own wording when name is "custom" (shown as typed in every language). */
  label?: string;
  quantity: number;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  weightKg?: number;
}

/** What one set contains. Prices, MOQ and cartons stay per set. */
export interface ISetContents {
  /** Pieces stack inside each other (planter shelves, baskets). */
  nested: boolean;
  pieces: ISetPiece[];
}

export interface IBoxSize {
  length: number;
  width: number;
  height: number;
}

export interface IContainerCapacity {
  twentyFoot: number;
  fortyFoot: number;
}

export interface IProductVariant {
  itemCode?: string;
  slug?: string;
  size: ProductSize;
  sizeName?: ILocalizedText;
  color: string;
  colorName?: ILocalizedText;
  colorHex?: string;
  weight?: number;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  dimensions?: string;
  title?: ILocalizedText;
  description?: ILocalizedText;
  specifications?: ILocalizedText;
  manufacturer?: ILocalizedText;
  materials?: ILocalizedText;
  stock: number;
  price: number;
  sku: string;
  images?: Array<string | IProductImage>;
  isPrimary?: boolean;
  attributes?: Record<string, string>;
}

export interface IColorGallery {
  color: string;
  images: IProductImage[];
}

export interface IProductTranslation {
  name: string;
  description: string;
  specifications?: string;
  manufacturer?: string;
  materials?: string;
}

export interface ILocalizedText {
  en: string;
  es: string;
  nl?: string;
  de?: string;
  ar?: string;
}

export interface IProductFieldTranslations {
  title: LocaleMap;
  description: LocaleMap;
  seoTitle: LocaleMap;
}

export type IProductTranslations = IProductFieldTranslations &
  Partial<Record<SupportedLocale, IProductTranslation>>;

export interface IProductImage {
  url: string;
  publicId?: string;
  altText: ILocalizedText;
  color?: string;
}

export interface IProductSeo {
  metaTitle: ILocalizedText;
  metaDescription: ILocalizedText;
  keywords: string[];
  canonicalUrl?: string;
}

export type DiscountType = "percentage" | "flat" | "none";

export interface IProductDiscount {
  type: DiscountType;
  value: number;
  discountPrice: number;
  isActive: boolean;
  startDate?: Date;
  endDate?: Date;
}

export interface IVariantFieldDef {
  key: string;
  label: string;
  type: "text" | "number" | "textarea" | "select";
  placeholder?: string;
  options?: string[];
  source?: "category" | "custom";
}

export interface IProduct extends Document {
  name: string;
  slug: string;
  slugPath: string;
  csvImportKey?: string;
  reservedSkus?: string[];
  previousPaths?: string[];
  lifecycle?: "draft" | "published" | "archived";
  description: string;
  sku?: string;
  itemCode?: string;
  isCustomizable: boolean;
  customizationTemplate?: mongoose.Types.ObjectId | null;
  unitType: ProductUnitType;
  /** Only used when unitType is "set". */
  setContents?: ISetContents | null;
  cbmPerUnit: number;
  dimensions?: string;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  weight?: number;
  primaryMeasure?: "size" | "weight";
  boxSize: IBoxSize;
  unitsPerBox: number;
  /** Export cartons buyers can choose from (the admin sets them; buyers cannot enter their own). */
  cartonOptions?: ICartonOption[];
  containerCapacity: IContainerCapacity;
  isB2B: boolean;
  isB2C: boolean;
  minimumOrderQty: number;
  hsCode?: string;
  countryOfOrigin?: string;
  category: mongoose.Types.ObjectId;
  secondaryCategoryIds?: mongoose.Types.ObjectId[];
  subcategory?: mongoose.Types.ObjectId | null;
  basePrice: number;
  discountPrice?: number;
  stock: number;
  variants: IProductVariant[];
  images: Array<string | IProductImage>;
  colorGalleries: IColorGallery[];
  volumeTiers: VolumeTier[];
  boxPricing: BoxPricing;
  customization: CustomizationOptions;
  seo: IProductSeo;
  averageRating: number;
  totalReviews: number;
  isActive: boolean;
  isFeatured: boolean;
  salesCount: number;
  isNewArrival: boolean;
  discount: IProductDiscount;
  translations: IProductTranslations;
  translationPending?: boolean;
  translationRetryAt?: Date;
  translationLeaseUntil?: Date;
  specifications?: ILocalizedText;
  manufacturer?: ILocalizedText;
  materials?: ILocalizedText;
  gsm?: number;
  /** How the size is shown: round (Ø × H), box (L × W × H), bag (W × H × gusset), flat (W × L). Empty = from the category. */
  shape?: ProductShape | null;
  leadTimeDays?: number;
  packagingNotes?: ILocalizedText;
  careInstructions?: ILocalizedText;
  variantFieldDefs?: IVariantFieldDef[];
  variantAttributes?: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

const localizedTextSchema = new Schema<ILocalizedText>(
  {
    en: { type: String, default: "" },
    es: { type: String, default: "" },
    nl: { type: String, default: "" },
    de: { type: String, default: "" },
    ar: { type: String, default: "" },
  },
  { _id: false },
);

const localeMapSchema = new Schema<LocaleMap>(
  {
    en: { type: String, default: "" },
    es: { type: String, default: "" },
    nl: { type: String, default: "" },
    de: { type: String, default: "" },
    ar: { type: String, default: "" },
  },
  { _id: false },
);

const productImageObjectSchema = new Schema<IProductImage>(
  {
    url: { type: String, required: true },
    publicId: { type: String },
    altText: { type: localizedTextSchema, default: () => ({}) },
    color: { type: String },
  },
  { _id: false },
);

const productVariantSchema = new Schema<IProductVariant>(
  {
    itemCode: { type: String, uppercase: true, trim: true, match: /^[A-Z]{4}-[0-9]{3}-[A-Z]{2}$/ },
    slug: { type: String, lowercase: true, trim: true },
    size: {
      type: String,
      enum: ["S", "M", "L", "XL", "ONE"],
      required: true,
    },
    sizeName: { type: localizedTextSchema },
    color: { type: String, required: true },
    colorName: { type: localizedTextSchema },
    colorHex: { type: String },
    weight: { type: Number, min: 0 },
    widthCm: { type: Number, min: 0 },
    heightCm: { type: Number, min: 0 },
    depthCm: { type: Number, min: 0 },
    dimensions: { type: String, trim: true },
    title: { type: localizedTextSchema },
    description: { type: localizedTextSchema },
    specifications: { type: localizedTextSchema },
    manufacturer: { type: localizedTextSchema },
    materials: { type: localizedTextSchema },
    stock: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true },
    sku: { type: String, required: true, unique: true },
    images: [{ type: Schema.Types.Mixed }],
    isPrimary: { type: Boolean, default: false },
    attributes: { type: Schema.Types.Mixed, default: () => ({}) },
  },
  { _id: false },
);

const variantFieldDefSchema = new Schema<IVariantFieldDef>(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["text", "number", "textarea", "select"],
      default: "text",
    },
    placeholder: { type: String, trim: true, default: "" },
    options: [{ type: String, trim: true }],
    source: { type: String, enum: ["category", "custom"], default: "custom" },
  },
  { _id: false },
);

const colorGallerySchema = new Schema<IColorGallery>(
  {
    color: { type: String, required: true },
    images: { type: [productImageObjectSchema], default: [] },
  },
  { _id: false },
);

const volumeTierSchema = new Schema<VolumeTier>(
  {
    minQty: { type: Number, required: true, min: 1 },
    maxQty: { type: Number, default: null },
    discountPct: { type: Number, default: 0, min: 0, max: 100 },
    unitPrice: { type: Number, default: null, min: 0 },
  },
  { _id: false },
);

const customizationSideSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: localizedTextSchema, default: () => ({}) },
    extraPrice: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const boxPricingSchema = new Schema<BoxPricing>(
  {
    unitsPerBox: { type: Number, default: DEFAULT_BOX_PRICING.unitsPerBox, min: 1 },
    extraDiscountPct: { type: Number, default: DEFAULT_BOX_PRICING.extraDiscountPct, min: 0 },
  },
  { _id: false },
);

const customizationChoiceSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: localizedTextSchema, default: () => ({}) },
    hex: { type: String, trim: true },
    extraPrice: { type: Number, default: null, min: 0 },
  },
  { _id: false },
);

const customizationPartSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: localizedTextSchema, default: () => ({}) },
    choices: { type: [customizationChoiceSchema], default: [] },
  },
  { _id: false },
);

const customizationSchema = new Schema<CustomizationOptions>(
  {
    enabled: { type: Boolean, default: true },
    moq: { type: Number, default: DEFAULT_CUSTOMIZATION.moq, min: 1 },
    brandedSurcharge: { type: Number, default: 0, min: 0 },
    sides: { type: [customizationSideSchema], default: () => DEFAULT_CUSTOMIZATION.sides },
    preset: { type: String, enum: CUSTOMIZATION_PRESETS, default: "custom" },
    modules: { type: [{ type: String, enum: CUSTOMIZATION_MODULES }], default: [] },
    colours: { type: [customizationChoiceSchema], default: [] },
    materials: { type: [customizationChoiceSchema], default: [] },
    parts: { type: [customizationPartSchema], default: [] },
    printOptionKeys: { type: [String], default: [] },
    sizeLimits: {
      minCm: { type: Number, default: null, min: 0 },
      maxCm: { type: Number, default: null, min: 0 },
    },
    estimateEnabled: { type: Boolean, default: false },
  },
  { _id: false },
);

const productTranslationSchema = new Schema<IProductTranslation>(
  {
    name: { type: String },
    description: { type: String },
    specifications: { type: String },
    manufacturer: { type: String },
    materials: { type: String },
  },
  { _id: false },
);

const productSeoSchema = new Schema<IProductSeo>(
  {
    metaTitle: { type: localizedTextSchema, default: () => ({}) },
    metaDescription: { type: localizedTextSchema, default: () => ({}) },
    keywords: [{ type: String }],
    canonicalUrl: { type: String },
  },
  { _id: false },
);

const productDiscountSchema = new Schema<IProductDiscount>(
  {
    type: {
      type: String,
      enum: ["percentage", "flat", "none"],
      default: "none",
    },
    value: { type: Number, default: 0, min: 0 },
    discountPrice: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: false },
    startDate: { type: Date },
    endDate: { type: Date },
  },
  { _id: false },
);

export const defaultProductDiscount = (): IProductDiscount => ({
  type: "none",
  value: 0,
  discountPrice: 0,
  isActive: false,
});

const toImageObjects = (images: Array<string | IProductImage> = []): IProductImage[] =>
  images.map((image) =>
    typeof image === "string"
      ? { url: image, altText: emptyLocaleMap() }
      : {
          url: image.url,
          publicId: image.publicId,
          altText: {
            ...emptyLocaleMap(),
            en: image.altText?.en ?? "",
            es: image.altText?.es ?? "",
            nl: image.altText?.nl ?? "",
            de: image.altText?.de ?? "",
            ar: image.altText?.ar ?? "",
          },
          color: image.color,
        },
  );

export const buildColorGalleries = (
  variants: IProductVariant[] = [],
  fallback: Array<string | IProductImage> = [],
): IColorGallery[] => {
  const grouped = new Map<string, IProductImage[]>();
  for (const variant of variants) {
    const images = toImageObjects(variant.images ?? []);
    if (!images.length) continue;
    const current = grouped.get(variant.color) ?? [];
    const seen = new Set(current.map((item) => item.url));
    for (const image of images) {
      if (seen.has(image.url)) continue;
      seen.add(image.url);
      current.push({ ...image, color: variant.color });
    }
    grouped.set(variant.color, current);
  }
  if (grouped.size === 0 && fallback.length > 0) {
    const primary = variants.find((item) => item.isPrimary) ?? variants[0];
    if (primary) {
      grouped.set(primary.color, toImageObjects(fallback).map((image) => ({
        ...image,
        color: primary.color,
      })));
    }
  }
  return [...grouped.entries()].map(([color, images]) => ({ color, images }));
};

const resolveCategorySlugs = async (
  categoryId?: mongoose.Types.ObjectId | string | null,
  subcategoryId?: mongoose.Types.ObjectId | string | null,
): Promise<{ categorySlug?: string; subcategorySlug?: string }> => {
  if (!categoryId) return {};
  const category = await Category.findById(categoryId).lean();
  if (!category) return {};

  if (subcategoryId) {
    const subcategory = await Category.findById(subcategoryId).lean();
    return {
      categorySlug: category.slug,
      subcategorySlug: subcategory?.slug,
    };
  }

  if (category.parentCategory) {
    const parent = await Category.findById(category.parentCategory).lean();
    return {
      categorySlug: parent?.slug ?? category.slug,
      subcategorySlug: parent ? category.slug : undefined,
    };
  }

  return { categorySlug: category.slug };
};

export async function assignProductSeoSlug(
  doc: IProduct,
  Model: Model<IProduct>,
): Promise<void> {
  const primary =
    doc.variants?.find((item) => item.isPrimary) ?? doc.variants?.[0];
  const { categorySlug, subcategorySlug } = await resolveCategorySlugs(
    doc.category,
    doc.subcategory,
  );
  const titleForSlug =
    doc.translations?.title?.es?.trim() ||
    doc.translations?.es?.name?.trim() ||
    doc.translations?.title?.en?.trim() ||
    doc.translations?.en?.name?.trim() ||
    doc.name;
  const colorForSlug =
    primary?.colorName?.es?.trim() ||
    primary?.colorName?.en?.trim() ||
    primary?.color;
  const generated = buildProductLeafSlug({
    title: titleForSlug,
    color: colorForSlug,
    size: primary?.size,
    dimensions: primary?.dimensions,
    widthCm: primary?.widthCm,
    heightCm: primary?.heightCm,
    depthCm: primary?.depthCm,
  });
  const nameSlug = slugify(titleForSlug);
  const incoming = doc.slug ? slugify(String(doc.slug)) : "";
  let leaf = generated || nameSlug || incoming || `product-${Date.now()}`;
  if (RESERVED_PRODUCT_SLUGS.has(leaf)) {
    leaf = `${leaf}-${shortSlugHash(String(doc._id ?? titleForSlug))}`;
  }
  let slugPath = buildProductSlugPath({ categorySlug, subcategorySlug, leaf });

  const excludeId = doc._id;
  let attempts = 0;
  while (
    RESERVED_PRODUCT_SLUGS.has(leaf) ||
    (await Model.exists({
      $or: [{ slug: leaf }, { slugPath }, { previousPaths: { $in: [leaf, slugPath] } }],
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    }))
  ) {
    attempts += 1;
    const hash = shortSlugHash(`${slugPath}-${doc._id ?? ""}-${attempts}`);
    leaf = `${generated || nameSlug}-${hash}`.slice(0, 180);
    slugPath = buildProductSlugPath({ categorySlug, subcategorySlug, leaf });
  }

  if (!doc.isNew && doc.slugPath && doc.slugPath !== slugPath) {
    doc.previousPaths = [...new Set([...(doc.previousPaths ?? []), doc.slugPath, ...(doc.slug && doc.slug !== leaf ? [doc.slug] : [])])];
  }
  doc.slug = leaf;
  doc.slugPath = slugPath;
  if (!doc.seo) {
    doc.seo = {
      metaTitle: emptyLocaleMap(),
      metaDescription: emptyLocaleMap(),
      keywords: [],
    };
  }
  doc.seo.canonicalUrl = `/${leaf}`;
  const maybeDoc = doc as IProduct & { markModified?: (path: string) => void };
  maybeDoc.markModified?.("slug");
  maybeDoc.markModified?.("slugPath");
  maybeDoc.markModified?.("seo");
}

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    csvImportKey: { type: String, select: false },
    reservedSkus: { type: [String], default: undefined, select: false },
    previousPaths: { type: [String], default: undefined },
    lifecycle: { type: String, enum: ["draft", "published", "archived"] },
    slugPath: { type: String, lowercase: true, trim: true },
    description: { type: String },
    sku: { type: String, trim: true },
    itemCode: { type: String, trim: true, uppercase: true },
    isCustomizable: { type: Boolean, default: false },
    customizationTemplate: {
      type: Schema.Types.ObjectId,
      ref: "DesignTemplate",
      default: null,
    },
    unitType: {
      type: String,
      enum: ["piece", "set", "dozen"],
      default: "piece",
    },
    setContents: {
      type: new Schema<ISetContents>(
        {
          nested: { type: Boolean, default: false },
          pieces: {
            type: [
              new Schema<ISetPiece>(
                {
                  name: { type: String, enum: SET_PIECE_NAMES, required: true },
                  label: { type: String, trim: true, maxlength: 60 },
                  quantity: { type: Number, required: true, min: 1, max: 100 },
                  widthCm: { type: Number, min: 0 },
                  heightCm: { type: Number, min: 0 },
                  depthCm: { type: Number, min: 0 },
                  weightKg: { type: Number, min: 0 },
                },
                { _id: false },
              ),
            ],
            default: [],
          },
        },
        { _id: false },
      ),
      default: null,
    },
    cbmPerUnit: { type: Number, default: 0, min: 0 },
    dimensions: { type: String, trim: true, maxlength: 80 },
    widthCm: { type: Number, min: 0 },
    heightCm: { type: Number, min: 0 },
    depthCm: { type: Number, min: 0 },
    weight: { type: Number, min: 0 },
    primaryMeasure: { type: String, enum: ["size", "weight"], default: "size" },
    boxSize: {
      length: { type: Number, default: 0, min: 0 },
      width: { type: Number, default: 0, min: 0 },
      height: { type: Number, default: 0, min: 0 },
    },
    unitsPerBox: { type: Number, default: 1, min: 1 },
    cartonOptions: {
      type: [
        new Schema<ICartonOption>(
          {
            key: { type: String, required: true, trim: true },
            label: { type: localizedTextSchema, default: () => ({}) },
            lengthCm: { type: Number, required: true, min: 0.1 },
            widthCm: { type: Number, required: true, min: 0.1 },
            heightCm: { type: Number, required: true, min: 0.1 },
            pcsPerCarton: { type: Number, required: true, min: 1 },
            grossWeightKg: { type: Number, default: null, min: 0 },
            isDefault: { type: Boolean, default: false },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    containerCapacity: {
      twentyFoot: { type: Number, default: 0, min: 0 },
      fortyFoot: { type: Number, default: 0, min: 0 },
    },
    isB2B: { type: Boolean, default: true },
    isB2C: { type: Boolean, default: true },
    minimumOrderQty: { type: Number, default: 1, min: 1 },
    hsCode: { type: String, trim: true, uppercase: true },
    countryOfOrigin: { type: String, trim: true, default: "Bangladesh" },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    secondaryCategoryIds: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    subcategory: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    basePrice: { type: Number, required: true },
    discountPrice: { type: Number, min: 0, default: 0 },
    stock: { type: Number, default: 0, min: 0 },
    variants: [productVariantSchema],
    images: [{ type: Schema.Types.Mixed }],
    colorGalleries: { type: [colorGallerySchema], default: [] },
    volumeTiers: { type: [volumeTierSchema], default: () => DEFAULT_VOLUME_TIERS },
    boxPricing: { type: boxPricingSchema, default: () => ({ ...DEFAULT_BOX_PRICING }) },
    customization: { type: customizationSchema, default: () => ({ ...DEFAULT_CUSTOMIZATION }) },
    seo: { type: productSeoSchema, default: () => ({}) },
    averageRating: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    salesCount: { type: Number, default: 0, min: 0, index: true },
    isNewArrival: { type: Boolean, default: true, index: true },
    discount: { type: productDiscountSchema, default: defaultProductDiscount },
    translations: {
      title: { type: localeMapSchema, default: emptyLocaleMap },
      description: { type: localeMapSchema, default: emptyLocaleMap },
      seoTitle: { type: localeMapSchema, default: emptyLocaleMap },
      en: { type: productTranslationSchema, default: () => ({}) },
      es: { type: productTranslationSchema, default: () => ({}) },
      nl: { type: productTranslationSchema, default: () => ({}) },
      de: { type: productTranslationSchema, default: () => ({}) },
      ar: { type: productTranslationSchema, default: () => ({}) },
    },
    translationPending: { type: Boolean, default: false, index: true },
    translationRetryAt: { type: Date },
    translationLeaseUntil: { type: Date },
    specifications: { type: localizedTextSchema },
    manufacturer: { type: localizedTextSchema },
    materials: { type: localizedTextSchema },
    gsm: { type: Number, min: 0 },
    shape: { type: String, enum: [...PRODUCT_SHAPES, null], default: undefined },
    leadTimeDays: { type: Number, min: 0 },
    packagingNotes: { type: localizedTextSchema },
    careInstructions: { type: localizedTextSchema },
    variantFieldDefs: { type: [variantFieldDefSchema], default: [] },
    variantAttributes: { type: Schema.Types.Mixed, default: () => ({}) },
  },
  { timestamps: true },
);

const syncProductTitleTranslations = (doc: IProduct): void => {
  if (!doc.translations) {
    doc.translations = {
      title: emptyLocaleMap(),
      description: emptyLocaleMap(),
      seoTitle: emptyLocaleMap(),
    };
  }

  const translations = doc.translations as IProductTranslations;
  if (!translations.title) translations.title = emptyLocaleMap();
  if (!translations.en) translations.en = { name: "", description: "" };
  if (!translations.es) translations.es = { name: "", description: "" };

  const titleEn =
    translations.title.en?.trim() ||
    translations.en?.name?.trim() ||
    doc.name?.trim() ||
    "";
  const titleEs =
    translations.title.es?.trim() ||
    translations.es?.name?.trim() ||
    "";

  translations.title.en = titleEn;
  translations.title.es = titleEs;
  translations.en.name = titleEn;
  translations.es.name = titleEs;

  // Keep legacy locale-name maps in sync for any other supported locales.
  for (const locale of ["nl", "de", "ar"] as const) {
    if (!translations[locale]) translations[locale] = { name: "", description: "" };
    const fromTitle = translations.title[locale]?.trim();
    const fromName = translations[locale]?.name?.trim();
    const resolved = fromTitle || fromName || "";
    if (resolved) {
      translations.title[locale] = resolved;
      translations[locale]!.name = resolved;
    }
  }

  doc.name = titleEn || doc.name;
  const maybeDoc = doc as IProduct & { markModified?: (path: string) => void };
  maybeDoc.markModified?.("translations");
  maybeDoc.markModified?.("name");
};

productSchema.pre("validate", async function (next) {
  try {
    syncProductTitleTranslations(this);
    if (this.isNew || this.isModified("variants")) {
      this.reservedSkus = reservedSkuKeys(this.reservedSkus ?? [], (this.variants ?? []).map(v => v.sku));
    }
    if (this.variants?.length) {
      const hasPrimary = this.variants.some((item) => item.isPrimary);
      if (!hasPrimary) this.variants[0].isPrimary = true;
      this.variants.forEach((variant) => {
        // The old "34x60-cm" placeholder is not a size: replace it on the next save.
        if (!variant.dimensions || isPlaceholderSize(variant.dimensions)) {
          variant.dimensions = variantDimensionSlug(variant) || undefined;
        }
      });
      this.colorGalleries = buildColorGalleries(this.variants, this.images);
      this.stock = this.variants.reduce((sum, item) => sum + (item.stock || 0), 0);
    }
    if (!this.volumeTiers?.length) this.volumeTiers = DEFAULT_VOLUME_TIERS;
    if (!this.boxPricing) this.boxPricing = { ...DEFAULT_BOX_PRICING };
    if (!this.customization) this.customization = { ...DEFAULT_CUSTOMIZATION };
    if (this.isCustomizable == null) {
      this.isCustomizable = Boolean(this.customization.enabled);
    }
    if (this.unitsPerBox == null || this.unitsPerBox < 1) {
      this.unitsPerBox = this.boxPricing?.unitsPerBox || 1;
    }
    if (this.boxPricing && this.unitsPerBox) {
      this.boxPricing.unitsPerBox = this.unitsPerBox;
    }
    await assignProductSeoSlug(this, this.constructor as Model<IProduct>);
    next();
  } catch (error) {
    next(error as Error);
  }
});

productSchema.pre("save", async function (next) {
  try {
    await assignProductSeoSlug(this, this.constructor as Model<IProduct>);
    next();
  } catch (error) {
    next(error as Error);
  }
});

productSchema.post("init", function (doc) {
  if (doc.salesCount == null) doc.salesCount = 0;
  if (doc.isNewArrival == null) doc.isNewArrival = true;
  if (!doc.discount) {
    doc.discount = defaultProductDiscount();
  } else {
    doc.discount.type = doc.discount.type ?? "none";
    doc.discount.value = doc.discount.value ?? 0;
    doc.discount.discountPrice = doc.discount.discountPrice ?? 0;
    doc.discount.isActive = doc.discount.isActive ?? false;
  }
  if (!doc.volumeTiers?.length) doc.volumeTiers = DEFAULT_VOLUME_TIERS;
  if (!doc.boxPricing) doc.boxPricing = { ...DEFAULT_BOX_PRICING };
  if (!doc.customization) doc.customization = { ...DEFAULT_CUSTOMIZATION };
  if (!doc.customization.sides?.length) {
    doc.customization.sides = DEFAULT_CUSTOMIZATION.sides;
  }
  if (doc.isCustomizable == null) {
    doc.isCustomizable = Boolean(doc.customization?.enabled);
  }
  if (doc.isB2B == null) doc.isB2B = true;
  if (doc.isB2C == null) doc.isB2C = true;
  if (doc.unitType == null) doc.unitType = "piece";
  if (doc.cbmPerUnit == null) doc.cbmPerUnit = 0;
  if (doc.unitsPerBox == null) doc.unitsPerBox = doc.boxPricing?.unitsPerBox || 1;
  if (doc.minimumOrderQty == null) doc.minimumOrderQty = 1;
  if (!doc.boxSize) doc.boxSize = { length: 0, width: 0, height: 0 };
  if (!doc.containerCapacity) doc.containerCapacity = { twentyFoot: 0, fortyFoot: 0 };
  if (!doc.slugPath && doc.slug) doc.slugPath = doc.slug;
});

productSchema.index({
  name: "text",
  "translations.en.name": "text",
  "translations.title.en": "text",
  slug: "text",
  slugPath: "text",
});
productSchema.index({ slugPath: 1 }, { unique: true, sparse: true });
productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ subcategory: 1, isActive: 1 });
productSchema.index({ isFeatured: 1, isActive: 1 });
productSchema.index({ salesCount: -1, isActive: 1 });
productSchema.index({ isNewArrival: 1, isActive: 1, createdAt: -1 });
productSchema.index(
  { itemCode: 1 },
  { unique: true, sparse: true, collation: { locale: "en", strength: 2 } },
);
productSchema.index({ hsCode: 1, isActive: 1 });
productSchema.index({ isCustomizable: 1, isActive: 1 });
productSchema.index({ isB2B: 1, isB2C: 1, isActive: 1 });

export const Product = mongoose.model<IProduct>("Product", productSchema);
