import { createHash } from "node:crypto";
import logger from "../config/logger.js";
import { triggerProductTranslationJob } from "../jobs/product-translation.job.js";
import { parseProductCsv } from "../utils/product-csv.js";
import {
  AUTO_CODE, ImportRowError, buildImportProduct, groupImportRows, isPendingPhoto,
  type ImportRowValues,
} from "../utils/product-import.js";
import { skuKey } from "../utils/sku-identity.js";
import { createProductSchema } from "../validations/product.validation.js";
import mongoose from "mongoose";
import { ProductRepository } from "../repositories/product.repository.js";
import { catalogueTaxonomy } from "./family-catalogue.service.js";
import { families, categoryPath, fieldsOf, validateAttributeValues } from "../constants/product-families.js";
import { CategoryRepository } from "../repositories/category.repository.js";
import { ApiError } from "../utils/api-error.js";
import {
  IProduct,
  IProductDiscount,
  IProductImage,
  IProductSeo,
  IProductVariant,
  IColorGallery,
  defaultProductDiscount,
  DiscountType,
} from "../models/product.model.js";
import { PreferredLanguage } from "../models/user.model.js";
import { getLocalizedField, Translatable } from "../utils/language.util.js";
import { slugify } from "../utils/slug.js";
import { isPlaceholderSize } from "../utils/product-shape.js";
import {
  DEFAULT_BOX_PRICING,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_CUSTOMIZATION_SIDES,
  DEFAULT_VOLUME_TIERS,
  type CustomizationOptions,
  type CustomizationSide,
  type VolumeTier,
} from "../utils/pricing.js";
import { CreateProductInput, UpdateProductInput } from "../validations/product.validation.js";
import {
  emptyLocaleMap,
  type LocaleMap,
  type SupportedLocale,
} from "../constants/locales.js";
import {
  buildFieldTranslations,
  expandFromEnglish,
  inferSourceLocale,
  withDeferredProductTranslations,
  type ProductFieldTranslations,
} from "./translation.service.js";
import type { IProductTranslation, IProductTranslations } from "../models/product.model.js";
import { colorLocaleMap, sizeLocaleMap } from "../constants/catalog-labels.js";
import {
  destroyRemovedCloudinaryUrls,
  mediaUrlsFromProduct,
} from "./upload.service.js";
import { cbmFromBoxSize, cbmFromCm } from "../utils/cbm.js";
import { calculateContainerCapacity } from "../utils/container.js";
import { settingsService } from "./settings.service.js";
import { assignVariantIdentifiers } from "../utils/variant-identifiers.js";

const withProductDefaults = <T extends object>(product: T) => {
  const source = product as T & {
    salesCount?: number;
    isNewArrival?: boolean;
    discount?: Partial<IProductDiscount>;
    volumeTiers?: unknown;
    boxPricing?: unknown;
    customization?: CustomizationOptions;
    slugPath?: string;
    slug?: string;
    isCustomizable?: boolean;
    isB2B?: boolean;
    isB2C?: boolean;
    unitType?: string;
    cbmPerUnit?: number;
    unitsPerBox?: number;
    minimumOrderQty?: number;
    itemCode?: string;
    sku?: string;
    hsCode?: string;
    countryOfOrigin?: string;
    boxSize?: { length?: number; width?: number; height?: number };
    containerCapacity?: { twentyFoot?: number; fortyFoot?: number };
  };
  const discount = source.discount ?? defaultProductDiscount();
  const isCustomizable = Boolean(
    source.isCustomizable || source.customization?.enabled,
  );
  return {
    ...product,
    salesCount: source.salesCount ?? 0,
    isNewArrival: source.isNewArrival ?? true,
    slugPath: source.slugPath || source.slug,
    volumeTiers: source.volumeTiers ?? DEFAULT_VOLUME_TIERS,
    boxPricing: source.boxPricing ?? DEFAULT_BOX_PRICING,
    customization: source.customization ?? DEFAULT_CUSTOMIZATION,
    isCustomizable,
    isB2B: source.isB2B ?? true,
    isB2C: source.isB2C ?? true,
    unitType: source.unitType ?? "piece",
    cbmPerUnit: source.cbmPerUnit ?? 0,
    unitsPerBox: source.unitsPerBox ?? DEFAULT_BOX_PRICING.unitsPerBox,
    minimumOrderQty: source.minimumOrderQty ?? 1,
    itemCode: (source.itemCode || source.sku || "").toString().trim().toUpperCase() || undefined,
    hsCode: source.hsCode,
    countryOfOrigin: source.countryOfOrigin ?? "Bangladesh",
    boxSize: source.boxSize ?? { length: 0, width: 0, height: 0 },
    containerCapacity: source.containerCapacity ?? { twentyFoot: 0, fortyFoot: 0 },
    discount: {
      type: discount.type ?? "none",
      value: discount.value ?? 0,
      discountPrice: discount.discountPrice ?? 0,
      isActive: discount.isActive ?? false,
      startDate: discount.startDate,
      endDate: discount.endDate,
    },
  };
};

const computeDiscountPrice = (basePrice: number, type: DiscountType, value: number) => {
  if (type === "none" || value <= 0) {
    return 0;
  }
  if (type === "percentage") {
    return Math.max(0, Number((basePrice * (1 - value / 100)).toFixed(2)));
  }
  return Math.max(0, Number((basePrice - value).toFixed(2)));
};

const mapVolumeTiers = (
  tiers?: Array<{
    minQty: number;
    maxQty?: number | null;
    discountPct?: number;
    unitPrice?: number | null;
  }>,
): VolumeTier[] | undefined =>
  tiers?.map((tier) => ({
    minQty: tier.minQty,
    maxQty: tier.maxQty ?? null,
    discountPct: tier.discountPct ?? 0,
    unitPrice: tier.unitPrice ?? null,
  }));

const mapCustomizationSides = async (
  sides?: Array<{
    key: string;
    extraPrice?: number;
    label?: { en?: string; es?: string; nl?: string; de?: string; ar?: string };
  }>,
): Promise<CustomizationSide[]> => {
  if (!sides?.length) return DEFAULT_CUSTOMIZATION_SIDES;
  return Promise.all(
    sides.map(async (side) => ({
      key: side.key,
      label: await expandFromEnglish(
        side.label,
        undefined,
        { fallback: side.label?.en || side.key },
      ),
      extraPrice: side.extraPrice ?? 0,
    })),
  );
};

const mapCustomization = async (source?: {
  enabled?: boolean;
  moq?: number;
  brandedSurcharge?: number;
  sides?: Array<{
    key: string;
    extraPrice?: number;
    label?: { en?: string; es?: string; nl?: string; de?: string; ar?: string };
  }>;
}): Promise<CustomizationOptions> => ({
  enabled: source?.enabled ?? DEFAULT_CUSTOMIZATION.enabled,
  moq: source?.moq ?? DEFAULT_CUSTOMIZATION.moq,
  brandedSurcharge: source?.brandedSurcharge ?? DEFAULT_CUSTOMIZATION.brandedSurcharge,
  sides: await mapCustomizationSides(source?.sides),
});

const resolveCbmPerUnit = (
  data: {
    cbmPerUnit?: number;
    boxSize?: { length?: number; width?: number; height?: number };
  },
  unitsPerBox: number,
  variants?: IProductVariant[],
  existing?: IProduct,
) => {
  if (data.cbmPerUnit != null && data.cbmPerUnit > 0) return data.cbmPerUnit;
  const box = data.boxSize ?? existing?.boxSize;
  const fromBox = cbmFromBoxSize(box);
  // The box holds many units: one unit takes its share of it.
  if (fromBox > 0) return Number((fromBox / Math.max(1, unitsPerBox)).toFixed(6));
  const primary = variants?.find((item) => item.isPrimary) ?? variants?.[0]
    ?? existing?.variants?.find((item) => item.isPrimary) ?? existing?.variants?.[0];
  return cbmFromCm(primary?.widthCm, primary?.heightCm, primary?.depthCm);
};

const applyChannelFields = async (
  data: CreateProductInput | UpdateProductInput,
  variants: IProductVariant[] | undefined,
  existing?: IProduct,
) => {
  const customizationEnabled = data.customization?.enabled ?? existing?.customization?.enabled;
  const isCustomizable =
    data.isCustomizable ?? existing?.isCustomizable ?? Boolean(customizationEnabled);
  const unitsPerBox =
    data.unitsPerBox ??
    data.boxPricing?.unitsPerBox ??
    existing?.unitsPerBox ??
    existing?.boxPricing?.unitsPerBox ??
    DEFAULT_BOX_PRICING.unitsPerBox;
  const cbmPerUnit = resolveCbmPerUnit(data, unitsPerBox, variants, existing);
  const container = calculateContainerCapacity(
    cbmPerUnit,
    await settingsService.containerConfig(),
  );
  let itemCode = data.itemCode?.trim().toUpperCase() || existing?.itemCode;
  if (!itemCode) {
    const categoryId = data.subCategoryId || data.subcategory || data.categoryId || data.category || String(existing?.subcategory ?? existing?.category ?? "");
    itemCode = await settingsService.nextItemCode(categoryId);
  }
  return {
    itemCode,
    isCustomizable,
    customizationTemplate: data.customizationTemplate ?? existing?.customizationTemplate ?? null,
    unitType: data.unitType ?? existing?.unitType ?? "piece",
    cbmPerUnit,
    boxSize: data.boxSize ?? existing?.boxSize ?? { length: 0, width: 0, height: 0 },
    unitsPerBox,
    containerCapacity: container,
    isB2B: data.isB2B ?? existing?.isB2B ?? true,
    isB2C: data.isB2C ?? existing?.isB2C ?? true,
    minimumOrderQty:
      data.minimumOrderQty ??
      existing?.minimumOrderQty ??
      data.customization?.moq ??
      existing?.customization?.moq ??
      1,
    hsCode: data.hsCode?.trim().toUpperCase() || existing?.hsCode,
    countryOfOrigin: data.countryOfOrigin?.trim() || existing?.countryOfOrigin || "Bangladesh",
  };
};


type ProductImageInput =
  | string
  | {
      url: string;
      altText?: Partial<LocaleMap>;
      color?: string;
    };

const normalizeImages = async (images: ProductImageInput[] = []): Promise<IProductImage[]> =>
  Promise.all(
    images.map(async (image) => {
      if (typeof image === "string") {
        return { url: image, altText: emptyLocaleMap() };
      }
      return {
        url: image.url,
        altText: await expandFromEnglish(image.altText),
        ...(image.color ? { color: image.color } : {}),
      };
    }),
  );

const emptySeo = (): IProductSeo => ({
  metaTitle: emptyLocaleMap(),
  metaDescription: emptyLocaleMap(),
  keywords: [],
});

const sanitizeVariantAttributes = (
  input?: Record<string, string | number | boolean> | Record<string, string>,
): Record<string, string> | undefined => {
  if (!input || typeof input !== "object") return undefined;
  const entries = Object.entries(input)
    .map(([key, value]) => [key.trim(), value == null ? "" : String(value).trim()] as const)
    .filter(([key, value]) => key.length > 0 && value.length > 0);
  return entries.length ? Object.fromEntries(entries) : undefined;
};

type TranslationInput = Pick<
  CreateProductInput,
  "description" | "title" | "translations" | "seo" | "specifications" | "manufacturer" | "materials"
> & {
  name?: string;
  sourceLanguage?: SupportedLocale;
};

const localeValue = (
  ...values: Array<string | undefined>
): string | undefined => values.find((value) => value?.trim());

const titleMapFromInput = (data: TranslationInput): Partial<LocaleMap> => ({
  en: localeValue(data.translations?.title?.en, data.title?.en, data.translations?.en?.name, data.name),
  es: localeValue(data.translations?.title?.es, data.title?.es, data.translations?.es?.name),
  nl: localeValue(data.translations?.title?.nl, data.title?.nl, data.translations?.nl?.name),
  de: localeValue(data.translations?.title?.de, data.title?.de, data.translations?.de?.name),
  ar: localeValue(data.translations?.title?.ar, data.title?.ar, data.translations?.ar?.name),
});

const descriptionMapFromInput = (data: TranslationInput): Partial<LocaleMap> => ({
  en: localeValue(
    data.translations?.description?.en,
    data.translations?.en?.description,
    data.description,
  ),
  es: localeValue(data.translations?.description?.es, data.translations?.es?.description),
  nl: localeValue(data.translations?.description?.nl, data.translations?.nl?.description),
  de: localeValue(data.translations?.description?.de, data.translations?.de?.description),
  ar: localeValue(data.translations?.description?.ar, data.translations?.ar?.description),
});

const seoTitleMapFromInput = (data: TranslationInput): Partial<LocaleMap> => ({
  en: localeValue(data.translations?.seoTitle?.en, data.seo?.metaTitle?.en),
  es: localeValue(data.translations?.seoTitle?.es, data.seo?.metaTitle?.es),
  nl: localeValue(data.translations?.seoTitle?.nl, data.seo?.metaTitle?.nl),
  de: localeValue(data.translations?.seoTitle?.de, data.seo?.metaTitle?.de),
  ar: localeValue(data.translations?.seoTitle?.ar, data.seo?.metaTitle?.ar),
});

const legacyBucket = (
  locale: SupportedLocale,
  fields: ProductFieldTranslations,
  data: TranslationInput,
  existing?: IProductTranslations,
): IProductTranslation => ({
  name: fields.title[locale],
  description: fields.description[locale],
  specifications:
    localeValue(
      data.translations?.[locale]?.specifications,
      locale === "en" ? data.specifications?.en : locale === "es" ? data.specifications?.es : undefined,
      existing?.[locale]?.specifications,
    ) || "",
  manufacturer:
    localeValue(
      data.translations?.[locale]?.manufacturer,
      locale === "en" ? data.manufacturer?.en : locale === "es" ? data.manufacturer?.es : undefined,
      existing?.[locale]?.manufacturer,
    ) || "",
  materials:
    localeValue(
      data.translations?.[locale]?.materials,
      locale === "en" ? data.materials?.en : locale === "es" ? data.materials?.es : undefined,
      existing?.[locale]?.materials,
    ) || "",
});

const assembleTranslations = (
  fields: ProductFieldTranslations,
  data: TranslationInput,
  existing?: IProductTranslations,
): IProductTranslations => ({
  title: fields.title,
  description: fields.description,
  seoTitle: fields.seoTitle,
  en: legacyBucket("en", fields, data, existing),
  es: legacyBucket("es", fields, data, existing),
  nl: legacyBucket("nl", fields, data, existing),
  de: legacyBucket("de", fields, data, existing),
  ar: legacyBucket("ar", fields, data, existing),
});

const buildAutoTranslations = async (
  data: TranslationInput,
  existing?: IProductTranslations,
): Promise<IProductTranslations> => {
  const titleInput = titleMapFromInput(data);
  const descriptionInput = descriptionMapFromInput(data);
  const seoTitleInput = seoTitleMapFromInput(data);
  const sourceLocale =
    data.sourceLanguage ??
    inferSourceLocale([titleInput, descriptionInput, seoTitleInput]);
  const translationInput = {
    title: titleInput,
    description: descriptionInput,
    seoTitle: seoTitleInput,
    primaryTitle: data.name || existing?.title?.en || existing?.en?.name,
    primaryDescription:
      data.description || existing?.description?.en || existing?.en?.description,
    sourceLocale,
    existing: {
      title: existing?.title,
      description: existing?.description,
      seoTitle: existing?.seoTitle,
    },
  };
  let fields: ProductFieldTranslations;
  try {
    fields = await buildFieldTranslations(translationInput);
  } catch (error) {
    logger.warn(`Product translation failed; using source text: ${error instanceof Error ? error.message : String(error)}`);
    const sourceTitle = titleInput[sourceLocale] || data.name || existing?.title?.en || "";
    const sourceDescription = descriptionInput[sourceLocale] || data.description || existing?.description?.en || "";
    const sourceSeoTitle = seoTitleInput[sourceLocale] || sourceTitle;
    const fallback = (source: string): LocaleMap => ({ ...emptyLocaleMap(), [sourceLocale]: source });
    fields = {
      title: fallback(sourceTitle),
      description: fallback(sourceDescription),
      seoTitle: fallback(sourceSeoTitle),
    };
  }
  return assembleTranslations(fields, data, existing);
};

const refId = (value: unknown): string => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object" && value && "_id" in value) {
    return String((value as { _id: unknown })._id);
  }
  return String(value);
};

const galleriesFromVariants = async (variants: IProductVariant[]): Promise<IColorGallery[]> => {
  const map = new Map<string, IProductImage[]>();
  for (const variant of variants) {
    const images = (
      await normalizeImages(
        (variant.images ?? []).map((image) =>
          typeof image === "string"
            ? image
            : { url: image.url, altText: image.altText, color: image.color },
        ),
      )
    ).map((image) => ({ ...image, color: image.color || variant.color }));
    if (!images.length) continue;
    const current = map.get(variant.color) ?? [];
    const seen = new Set(current.map((item) => item.url));
    for (const image of images) {
      if (!seen.has(image.url)) {
        seen.add(image.url);
        current.push(image);
      }
    }
    map.set(variant.color, current);
  }
  return [...map.entries()].map(([color, images]) => ({ color, images }));
};

export class ProductService {
  constructor(
    private productRepo: ProductRepository,
    private categoryRepo: CategoryRepository,
  ) {}

  private async publicScope() {
    const active = (await catalogueTaxonomy()).map(entry => entry.row._id);
    return { isActive: true, category: { $in: active }, lifecycle: { $nin: ["draft", "archived"] },
      $or: [{ subcategory: null }, { subcategory: { $in: active } }] };
  }

  /**
   * Price fields only, for products a signed-in buyer already has on screen.
   * Pages are rendered anonymously (without prices); the browser fills them in.
   * The price-lock middleware strips these again for viewers without access.
   */
  async getPricesByIds(ids: string[]) {
    const rows = await this.productRepo.findAll(
      { _id: { $in: ids }, ...await this.publicScope() },
      { limit: ids.length },
    );
    return rows.map((row) => ({
      _id: row._id,
      basePrice: row.basePrice,
      discountPrice: row.discountPrice,
      discount: row.discount,
      volumeTiers: row.volumeTiers,
      boxPricing: row.boxPricing,
      variants: (row.variants ?? []).map((variant) => ({ sku: variant.sku, price: variant.price })),
      customization: row.customization
        ? {
            brandedSurcharge: row.customization.brandedSurcharge,
            sides: (row.customization.sides ?? []).map((side) => ({ key: side.key, extraPrice: side.extraPrice })),
          }
        : undefined,
    }));
  }

  async maskPrivateAttributes(rows: unknown[]) {
    const taxonomy = await catalogueTaxonomy();
    const hidden = new Map(taxonomy.map(e => [String(e.row._id), new Set(e.fields.filter(f => !f.buyerVisible).map(f => f.key))]));
    for (const row of rows) {
      const product = row as Partial<IProduct>;
      const keys = hidden.get(refId(product.subcategory) || refId(product.category));
      if (!keys?.size) continue;
      for (const key of keys) {
        if (product.variantAttributes) delete product.variantAttributes[key];
        for (const variant of product.variants ?? []) if (variant.attributes) delete variant.attributes[key];
      }
      if (product.variantFieldDefs) product.variantFieldDefs = product.variantFieldDefs.filter(field => !keys.has(field.key));
    }
  }

  async getProductById(id: string, language: PreferredLanguage = "en", staff = false) {
    const product = /^[0-9a-fA-F]{24}$/.test(id)
      ? await this.productRepo.findById(id)
      : await this.productRepo.findBySlugOrPath(id);
    if (!product || (!staff && !await this.productRepo.exists({ _id: product._id, ...await this.publicScope() }))) {
      throw new ApiError(404, "Product not found");
    }
    return withProductDefaults(getLocalizedField(product, language));
  }

  async getProductBySlug(slug: string, language: PreferredLanguage = "en", staff = false) {
    const normalized = decodeURIComponent(slug).trim().toLowerCase();
    const product =
      (await this.productRepo.findBySlug(normalized)) ??
      (await this.productRepo.findBySlugOrPath(normalized));
    if (!product || (!staff && !await this.productRepo.exists({ _id: product._id, ...await this.publicScope() }))) {
      throw new ApiError(404, "Product not found");
    }
    return withProductDefaults(getLocalizedField(product, language));
  }

  async getProductByPath(slugPath: string, language: PreferredLanguage = "en", staff = false) {
    const product = await this.productRepo.findBySlugPath(slugPath);
    if (!product || (!staff && !await this.productRepo.exists({ _id: product._id, ...await this.publicScope() }))) {
      throw new ApiError(404, "Product not found");
    }
    return withProductDefaults(getLocalizedField(product, language));
  }

  async getRelatedProducts(
    id: string,
    language: PreferredLanguage = "en",
    limit = 8,
  ) {
    const product = await this.getProductById(id, language);
    const categoryId = refId(product.category);
    const subcategoryId = refId(product.subcategory);
    const excludeId = String(product._id);

    const collect = async (filter: { category?: string; subcategory?: string }) => {
      const result = await this.getAllProducts({
        page: 1,
        limit: limit + 8,
        language,
        isActive: true,
        ...filter,
      });
      return result.data.filter((item: { _id: unknown }) => String(item._id) !== excludeId);
    };

    let related = subcategoryId
      ? await collect({ subcategory: subcategoryId })
      : [];
    if (related.length < limit && categoryId) {
      const extra = await collect({ category: categoryId });
      const seen = new Set(related.map((item: { _id: unknown }) => String(item._id)));
      related = [
        ...related,
        ...extra.filter((item: { _id: unknown }) => !seen.has(String(item._id))),
      ];
    }
    return related.slice(0, limit).map((item: { _id?: unknown; slug?: string; slugPath?: string }) => {
      const slugPath = item.slugPath || item.slug || "";
      const slug =
        item.slug ||
        (slugPath.includes("/") ? slugPath.slice(slugPath.lastIndexOf("/") + 1) : slugPath);
      return {
        ...item,
        _id: String(item._id ?? ""),
        slug,
        slugPath,
      };
    });
  }

  async getAllProducts(query: {
    page?: number;
    limit?: number;
    category?: string;
    subcategory?: string;
    search?: string;
    itemCode?: string;
    minPrice?: number;
    maxPrice?: number;
    discountActive?: boolean;
    isActive?: boolean;
    includeInactive?: boolean;
    isCustomizable?: boolean;
    isB2B?: boolean;
    isB2C?: boolean;
    language?: PreferredLanguage;
  }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const language = query.language ?? "en";
    void settingsService.backfillMissingItemCodes();
    const category = await this.resolveCategoryId(query.category);
    const subcategory = await this.resolveCategoryId(query.subcategory);
    if ((query.category && !category) || (query.subcategory && !subcategory)) {
      return { data: [], total: 0, page, limit };
    }

    const focusId = subcategory ?? category;
    let categoryIds: string[] | undefined;
    if (focusId) {
      const taxonomy = await catalogueTaxonomy();
      const focus = taxonomy.find(entry => String(entry.row._id) === focusId);
      categoryIds = focus && families.some(f => f.slug === focus.row.slug)
        ? taxonomy.filter(entry => entry.family === focus.row.slug || entry.path.some(n => String(n._id) === focusId)).map(entry => String(entry.row._id))
        : [focusId, ...(await this.categoryRepo.findDescendantIds(focusId))];
    }

    const publicScope = query.includeInactive || query.isActive === false ? undefined : await this.publicScope();
    const result = query.search
      ? await this.productRepo.search(query.search, language, {
          publicScope,
          categoryIds,
          itemCode: query.itemCode,
          minPrice: query.minPrice,
          maxPrice: query.maxPrice,
          discountActive: query.discountActive,
          isActive: query.isActive,
          includeInactive: query.includeInactive,
          isCustomizable: query.isCustomizable,
          isB2B: query.isB2B,
          isB2C: query.isB2C,
          language,
        }, { skip, limit, sort: { createdAt: -1, _id: -1 } })
      : await this.productRepo.getProductsWithAggregation(
          {
            publicScope,
            categoryIds,
            search: query.search,
            itemCode: query.itemCode,
            minPrice: query.minPrice,
            maxPrice: query.maxPrice,
            discountActive: query.discountActive,
            isActive: query.isActive,
            includeInactive: query.includeInactive,
            isCustomizable: query.isCustomizable,
            isB2B: query.isB2B,
            isB2C: query.isB2C,
            language,
          },
          { skip, limit, sort: { createdAt: -1, _id: -1 } },
        );

    return {
      ...result,
      data: result.data.map((product: Translatable) =>
        withProductDefaults(getLocalizedField(product, language)),
      ),
      page,
      limit,
    };
  }

  async searchProducts(
    search: string,
    query: {
      page?: number;
      limit?: number;
      category?: string;
      subcategory?: string;
      itemCode?: string;
      minPrice?: number;
      maxPrice?: number;
      discountActive?: boolean;
      isActive?: boolean;
      includeInactive?: boolean;
      isCustomizable?: boolean;
      isB2B?: boolean;
      isB2C?: boolean;
      language?: PreferredLanguage;
    } = {},
  ) {
    return this.getAllProducts({ ...query, search });
  }

  async importProducts(csv: string, apply: boolean) {
    const report: { row: number; status: string; message?: string }[] = [];
    const prepared: { row: number; data: CreateProductInput; key: string }[] = [];
    const seen = new Set<string>();
    for (const { row, valid, values } of parseProductCsv(csv)) {
      try {
        if (!valid) throw new Error("Column count differs from header");
        const category = await this.resolveCategoryId(values.category);
        const subcategory = await this.resolveCategoryId(values.subcategory);
        if (!category || (values.subcategory && !subcategory)) throw new Error("Unknown category");
        if (subcategory) await this.assertValidSubcategory(category, subcategory);
        const parsed = createProductSchema.safeParse({ body: {
          name: values.name, description: values.description || undefined, category, subcategory,
          images: [values.image], sku: values.sku, basePrice: Number(values.basePrice),
          stock: Number(values.stock || 0), lifecycle: "draft",
          variants: values.variants ? JSON.parse(values.variants) : undefined,
        } });
        if (!parsed.success) throw new Error(parsed.error.issues.map(i => i.path.join(".") + " " + i.message).join(", "));
        const data = parsed.data.body;
        const key = await this.checkImportCandidate(data, category, subcategory, seen);
        if (!key) {
          report.push({ row, status: "unchanged" });
          continue;
        }
        prepared.push({ row, data, key });
        report.push({ row, status: "ready" });
      } catch (error) {
        report.push({ row, status: "error", message: error instanceof Error ? error.message : "Invalid row" });
      }
    }
    if (apply && !report.some(r => r.status === "error")) {
      for (const item of prepared) {
        const result = report.find(r => r.row === item.row)!;
        try { await this.createProduct(item.data, item.key); result.status = "created"; }
        catch (error) { result.status = "error"; result.message = error instanceof ApiError ? error.message : "Could not save row"; }
      }
    }
    return report;
  }

  /**
   * Shared checks for CSV and spreadsheet imports. Returns the import key, or
   * null when the same product was already imported. Throws on any problem.
   * AUTO_CODE SKUs are placeholders that the create logic replaces with the
   * category's next item code, so they are not checked for duplicates.
   */
  private async checkImportCandidate(data: CreateProductInput, category: string, subcategory: string | undefined, seen: Set<string>) {
    await this.checkPlacement(category, subcategory, [], data.variants);
    const skus = (data.variants?.length ? data.variants.map(v => v.sku) : [data.sku ?? ""]).filter(sku => sku && sku !== AUTO_CODE);
    const identities = skus.map(skuKey);
    if (new Set(identities).size !== skus.length || identities.some(k => seen.has(k))) throw new Error("Duplicate SKU in file");
    identities.forEach(k => seen.add(k));
    const key = createHash("sha256").update(JSON.stringify(data)).digest("hex");
    if (await this.productRepo.exists({ csvImportKey: key })) return null;
    for (const sku of skus) {
      if (await this.productRepo.findBySku(sku)) throw new Error("SKU already exists: " + sku);
    }
    return key;
  }

  /**
   * Spreadsheet import from the admin's Excel template (rows already read in the browser).
   * Validates everything first; with apply, creates drafts only when no group has an error.
   */
  async importProductRows(input: { row: number; values: ImportRowValues }[], apply: boolean) {
    type ReportRow = { row: number; rows: number[]; product: string; status: string; message?: string };
    const report: ReportRow[] = [];
    const prepared: { report: ReportRow; data: CreateProductInput; key: string }[] = [];
    const seen = new Set<string>();
    const categories = (await this.categoryRepo.findAll()).filter(node => !node.deletedAt);
    const findCategory = (value: string) => {
      const wanted = value.trim().toLowerCase();
      if (!wanted) return undefined;
      const match = categories.find(node => String(node._id) === value.trim() || node.slug?.toLowerCase() === wanted)
        ?? categories.find(node => [node.name, node.translations?.en?.name].some(name => name?.trim().toLowerCase() === wanted));
      return match ? String(match._id) : undefined;
    };
    for (const group of groupImportRows(input)) {
      const entry: ReportRow = { row: group.rows[0]!.row, rows: group.rows.map(r => r.row), product: group.label, status: "ready" };
      report.push(entry);
      try {
        const categoryText = group.rows.map(r => r.values.category?.trim()).find(Boolean) ?? "";
        const subcategoryText = group.rows.map(r => r.values.subcategory?.trim()).find(Boolean) ?? "";
        if (!categoryText) throw new ImportRowError("Category is required");
        const category = findCategory(categoryText);
        if (!category) throw new ImportRowError(`Unknown category: "${categoryText}"`);
        const subcategory = subcategoryText ? findCategory(subcategoryText) : undefined;
        if (subcategoryText && !subcategory) throw new ImportRowError(`Unknown subcategory: "${subcategoryText}"`);
        if (subcategory) await this.assertValidSubcategory(category, subcategory);
        const body = buildImportProduct(group, { category, subcategory });
        entry.product = body.name;
        const parsed = createProductSchema.safeParse({ body });
        if (!parsed.success) throw new ImportRowError(parsed.error.issues.map(i => i.path.slice(1).join(".") + ": " + i.message).join("; "));
        const data = parsed.data.body;
        const photos = [...data.images, ...(data.variants ?? []).flatMap(v => v.images ?? [])]
          .map(image => typeof image === "string" ? image : image.url);
        if (apply && photos.some(isPendingPhoto)) throw new ImportRowError("Photos were not uploaded yet");
        const key = await this.checkImportCandidate(data, category, subcategory, seen);
        if (!key) {
          entry.status = "unchanged";
          entry.message = "Already imported";
          continue;
        }
        prepared.push({ report: entry, data, key });
      } catch (error) {
        entry.status = "error";
        entry.message = error instanceof Error ? error.message : "Invalid rows";
      }
    }
    if (apply && !report.some(r => r.status === "error")) {
      for (const item of prepared) {
        try {
          const product = await this.createProduct(item.data, item.key);
          item.report.status = "created";
          item.report.message = product.itemCode ? `Item code ${product.itemCode}` : undefined;
        } catch (error) {
          item.report.status = "error";
          item.report.message = error instanceof ApiError ? error.message : "Could not save this product";
        }
      }
    }
    return report;
  }

  async createProduct(data: CreateProductInput, csvImportKey?: string) {
    const product = await withDeferredProductTranslations(() => this.createProductWithDeferredTranslations(data, csvImportKey));
    triggerProductTranslationJob();
    return product;
  }

  private async createProductWithDeferredTranslations(data: CreateProductInput, csvImportKey?: string) {
    const translations = await buildAutoTranslations(data);
    const name = translations.title.en || data.name;
    const categoryId = data.categoryId || data.category;
    const subcategoryId = data.subCategoryId ?? data.subcategory ?? null;

    if (data.basePrice < 0) {
      throw new ApiError(400, "Price cannot be negative");
    }

    await this.assertAssignableCategory(categoryId);

    if (subcategoryId) {
      await this.assertValidSubcategory(categoryId, subcategoryId);
    }

    await this.checkPlacement(categoryId, subcategoryId, data.secondaryCategoryIds, data.variants);
    const slug = data.slug ? slugify(data.slug) : undefined;
    const images = await normalizeImages(data.images);
    const variants = await this.buildVariants({
      variants: data.variants,
      sku: data.sku,
      stock: data.stock,
      basePrice: data.basePrice,
      name,
    });

    const [specifications, manufacturer, materials, customization] = await Promise.all([
      expandFromEnglish(
        {
          en: data.specifications?.en || data.translations?.en?.specifications || "",
          es: data.specifications?.es || data.translations?.es?.specifications,
          nl: data.specifications?.nl,
          de: data.specifications?.de,
          ar: data.specifications?.ar,
        },
      ),
      expandFromEnglish(
        {
          en: data.manufacturer?.en || data.translations?.en?.manufacturer || "",
          es: data.manufacturer?.es || data.translations?.es?.manufacturer,
          nl: data.manufacturer?.nl,
          de: data.manufacturer?.de,
          ar: data.manufacturer?.ar,
        },
      ),
      expandFromEnglish(
        {
          en: data.materials?.en || data.translations?.en?.materials || "",
          es: data.materials?.es || data.translations?.es?.materials,
          nl: data.materials?.nl,
          de: data.materials?.de,
          ar: data.materials?.ar,
        },
      ),
      data.customization ? mapCustomization(data.customization) : Promise.resolve(undefined),
    ]);

    const channel = await applyChannelFields(data, variants);
    const identifiedVariants = assignVariantIdentifiers(variants, channel.itemCode);
    identifiedVariants.forEach((variant, index) => {
      if (variants[index]?.itemCode && variants[index]?.sku === variants[index]?.itemCode && variant.itemCode) {
        variant.sku = variant.itemCode;
      }
    });
    if (!data.variants?.length && /^[A-Z]{4}-[0-9]{3}$/.test(data.sku ?? "") && data.sku !== channel.itemCode) {
      identifiedVariants[0]!.sku = channel.itemCode;
    }
    await this.validateVariantSkus(identifiedVariants);
    const duplicateCode = await this.productRepo.findOne({ itemCode: channel.itemCode });
    if (duplicateCode) {
      throw new ApiError(400, "Item code already exists");
    }

    return this.productRepo.create({
      csvImportKey,
      translationPending: true,
      translationRetryAt: new Date(),
      name,
      ...(slug ? { slug } : {}),
      description: translations.description.en || data.description || "",
      sku: identifiedVariants[0]?.sku || data.sku,
      itemCode: channel.itemCode,
      isCustomizable: channel.isCustomizable,
      customizationTemplate: channel.customizationTemplate as IProduct["customizationTemplate"],
      unitType: channel.unitType,
      // Set contents only mean something for products sold as sets.
      setContents: channel.unitType === "set" ? (data.setContents ?? null) : null,
      cbmPerUnit: channel.cbmPerUnit,
      dimensions: data.dimensions,
      widthCm: data.widthCm,
      heightCm: data.heightCm,
      depthCm: data.depthCm,
      weight: data.weight,
      primaryMeasure: data.primaryMeasure,
      boxSize: channel.boxSize,
      unitsPerBox: channel.unitsPerBox,
      cartonOptions: (data.cartonOptions ?? []) as IProduct["cartonOptions"],
      containerCapacity: channel.containerCapacity,
      isB2B: channel.isB2B,
      isB2C: channel.isB2C,
      minimumOrderQty: channel.minimumOrderQty,
      hsCode: channel.hsCode,
      countryOfOrigin: channel.countryOfOrigin,
      secondaryCategoryIds: data.secondaryCategoryIds as unknown as IProduct["secondaryCategoryIds"],
      category: categoryId as unknown as IProduct["category"],
      subcategory: subcategoryId
        ? (subcategoryId as unknown as IProduct["subcategory"])
        : null,
      basePrice: data.basePrice,
      discountPrice: data.discountPrice ?? undefined,
      stock: data.stock ?? variants.reduce((sum, item) => sum + item.stock, 0),
      variants: identifiedVariants,
      images,
      colorGalleries: data.colorGalleries?.length
        ? await Promise.all(
            data.colorGalleries.map(async (gallery) => ({
              color: gallery.color,
              images: await normalizeImages(gallery.images),
            })),
          )
        : await galleriesFromVariants(variants),
      volumeTiers: mapVolumeTiers(data.volumeTiers),
      boxPricing: data.boxPricing,
      customization,
      seo: {
        ...emptySeo(),
        ...data.seo,
        metaTitle: {
          ...emptyLocaleMap(),
          ...translations.seoTitle,
        },
        metaDescription: {
          ...emptyLocaleMap(),
          ...translations.description,
          ...(data.seo?.metaDescription ?? {}),
        },
        keywords: data.seo?.keywords ?? [],
        canonicalUrl: data.seo?.canonicalUrl || undefined,
      },
      translations,
      specifications,
      manufacturer,
      materials,
      gsm: data.gsm,
      ...(data.shape ? { shape: data.shape } : {}),
      leadTimeDays: data.leadTimeDays,
      packagingNotes: data.packagingNotes
        ? await expandFromEnglish(data.packagingNotes)
        : undefined,
      careInstructions: data.careInstructions
        ? await expandFromEnglish(data.careInstructions)
        : undefined,
      variantFieldDefs: data.variantFieldDefs ?? [],
      variantAttributes: sanitizeVariantAttributes(data.variantAttributes) ?? {},
      isFeatured: data.isFeatured ?? false,
      lifecycle: data.lifecycle ?? (data.isActive === false ? "draft" : "published"),
      isActive: data.lifecycle ? data.lifecycle === "published" : data.isActive ?? true,
      salesCount: 0,
      isNewArrival: data.isNewArrival ?? true,
      discount: defaultProductDiscount(),
    });
  }

  async updateProduct(id: string, data: UpdateProductInput) {
    const product = await withDeferredProductTranslations(() => this.updateProductWithDeferredTranslations(id, data));
    if (product.translationPending) triggerProductTranslationJob();
    return product;
  }

  private async updateProductWithDeferredTranslations(id: string, data: UpdateProductInput) {
    const existing = await this.productRepo.findById(id);
    if (!existing) {
      throw new ApiError(404, "Product not found");
    }

    if (data.basePrice !== undefined && data.basePrice < 0) {
      throw new ApiError(400, "Price cannot be negative");
    }

    const categoryId = data.categoryId || data.category;
    const subcategoryId =
      data.subCategoryId !== undefined ? data.subCategoryId : data.subcategory;

    if (categoryId) {
      await this.assertAssignableCategory(categoryId);
    }

    const primary = categoryId || refId(existing.category);
    const child = subcategoryId === undefined ? refId(existing.subcategory) : subcategoryId;
    if ((categoryId || subcategoryId !== undefined) && child) await this.assertValidSubcategory(primary, child);
    if (categoryId || subcategoryId !== undefined || data.secondaryCategoryIds || data.variants || data.lifecycle === "published" || data.isActive === true) {
      await this.checkPlacement(primary, child, data.secondaryCategoryIds ?? existing.secondaryCategoryIds?.map(String), data.variants ?? existing.variants);
    }

    const patch: Partial<IProduct> = {};
    if (data.secondaryCategoryIds) patch.secondaryCategoryIds = data.secondaryCategoryIds as unknown as IProduct["secondaryCategoryIds"];

    if (data.name || data.title?.en) {
      patch.name = data.title?.en || data.name;
    }
    if (data.description !== undefined) {
      patch.description = data.description;
    }
    if (data.sku !== undefined) {
      patch.sku = data.sku;
    }
    if (data.basePrice !== undefined) {
      patch.basePrice = data.basePrice;
    }
    if (data.discountPrice !== undefined) {
      patch.discountPrice = data.discountPrice ?? undefined;
    }
    if (data.stock !== undefined) {
      patch.stock = data.stock;
    }
    if (data.isFeatured !== undefined) {
      patch.isFeatured = data.isFeatured;
    }
    if (data.isActive !== undefined) {
      patch.isActive = data.isActive;
      patch.lifecycle = data.isActive ? "published" : existing.lifecycle === "archived" ? "archived" : "draft";
    }
    if (data.lifecycle) {
      patch.lifecycle = data.lifecycle;
      patch.isActive = data.lifecycle === "published";
    }
    if (data.variantFieldDefs) {
      patch.variantFieldDefs = data.variantFieldDefs;
    }
    if (data.variantAttributes) {
      patch.variantAttributes = sanitizeVariantAttributes(data.variantAttributes) ?? {};
    }
    if (data.isNewArrival !== undefined) {
      patch.isNewArrival = data.isNewArrival;
    }
    if (categoryId) {
      patch.category = categoryId as unknown as IProduct["category"];
    }
    if (subcategoryId !== undefined) {
      patch.subcategory = subcategoryId
        ? (subcategoryId as unknown as IProduct["subcategory"])
        : null;
    }
    if (data.images) {
      patch.images = await normalizeImages(data.images);
    }
    if (data.colorGalleries) {
      patch.colorGalleries = await Promise.all(
        data.colorGalleries.map(async (gallery) => ({
          color: gallery.color,
          images: await normalizeImages(gallery.images),
        })),
      );
    }
    if (data.volumeTiers) {
      patch.volumeTiers = mapVolumeTiers(data.volumeTiers);
    }
    if (data.boxPricing) {
      patch.boxPricing = data.boxPricing;
    }
    if (data.customization) {
      patch.customization = await mapCustomization(data.customization);
    }
    const channel = await applyChannelFields(data, data.variants as IProductVariant[] | undefined, existing);
    if (patch.variants) patch.variants = assignVariantIdentifiers(patch.variants, channel.itemCode);
    if (channel.itemCode && channel.itemCode !== existing.itemCode) {
      const duplicateCode = await this.productRepo.findOne({
        itemCode: channel.itemCode,
        _id: { $ne: existing._id },
      });
      if (duplicateCode) {
        throw new ApiError(400, "Item code already exists");
      }
    }
    patch.itemCode = channel.itemCode;
    patch.isCustomizable = channel.isCustomizable;
    patch.customizationTemplate = channel.customizationTemplate as IProduct["customizationTemplate"];
    patch.unitType = channel.unitType;
    if (channel.unitType !== "set") patch.setContents = null;
    else if (data.setContents !== undefined) patch.setContents = data.setContents;
    patch.cbmPerUnit = channel.cbmPerUnit;
    if (data.dimensions !== undefined) patch.dimensions = data.dimensions;
    if (data.widthCm !== undefined) patch.widthCm = data.widthCm;
    if (data.heightCm !== undefined) patch.heightCm = data.heightCm;
    if (data.depthCm !== undefined) patch.depthCm = data.depthCm;
    if (data.weight !== undefined) patch.weight = data.weight;
    if (data.primaryMeasure !== undefined) patch.primaryMeasure = data.primaryMeasure;
    patch.boxSize = channel.boxSize;
    patch.unitsPerBox = channel.unitsPerBox;
    if (data.cartonOptions !== undefined) patch.cartonOptions = data.cartonOptions as IProduct["cartonOptions"];
    patch.containerCapacity = channel.containerCapacity;
    patch.isB2B = channel.isB2B;
    patch.isB2C = channel.isB2C;
    patch.minimumOrderQty = channel.minimumOrderQty;
    patch.hsCode = channel.hsCode;
    patch.countryOfOrigin = channel.countryOfOrigin;
    if (patch.boxPricing) {
      patch.boxPricing = { ...patch.boxPricing, unitsPerBox: channel.unitsPerBox };
    } else if (data.unitsPerBox) {
      patch.boxPricing = {
        ...(existing.boxPricing ?? DEFAULT_BOX_PRICING),
        unitsPerBox: channel.unitsPerBox,
      };
    }
    const shouldTranslate = Boolean(
      data.name ||
        data.title ||
        data.description !== undefined ||
        data.translations ||
        data.seo ||
        data.sourceLanguage ||
        data.specifications ||
        data.manufacturer ||
        data.materials,
    );
    if (shouldTranslate) {
      const translations = await buildAutoTranslations(data, existing.translations);
      patch.translations = translations;
      patch.name = translations.title.en || data.title?.en || data.name || existing.name;
      if (data.description !== undefined || data.translations) {
        patch.description = translations.description.en || data.description || existing.description;
      }
      patch.seo = {
        ...emptySeo(),
        ...existing.seo,
        ...data.seo,
        metaTitle: {
          ...emptyLocaleMap(),
          ...existing.seo?.metaTitle,
          ...translations.seoTitle,
          ...(data.seo?.metaTitle ?? {}),
        },
        metaDescription: {
          ...emptyLocaleMap(),
          ...existing.seo?.metaDescription,
          ...translations.description,
          ...(data.seo?.metaDescription ?? {}),
        },
        keywords: data.seo?.keywords ?? existing.seo?.keywords ?? [],
        canonicalUrl: data.seo?.canonicalUrl || existing.seo?.canonicalUrl || undefined,
      };
    } else if (data.seo) {
      patch.seo = {
        ...emptySeo(),
        ...existing.seo,
        ...data.seo,
        keywords: data.seo.keywords ?? existing.seo?.keywords ?? [],
        canonicalUrl: data.seo.canonicalUrl || existing.seo?.canonicalUrl || undefined,
      };
    }
    if (data.specifications || data.translations?.en?.specifications !== undefined) {
      patch.specifications = await expandFromEnglish(
        {
          en: data.specifications?.en || data.translations?.en?.specifications || "",
          es: data.specifications?.es || data.translations?.es?.specifications,
          nl: data.specifications?.nl,
          de: data.specifications?.de,
          ar: data.specifications?.ar,
        },
        existing.specifications,
      );
    }
    if (data.manufacturer || data.translations?.en?.manufacturer !== undefined) {
      patch.manufacturer = await expandFromEnglish(
        {
          en: data.manufacturer?.en || data.translations?.en?.manufacturer || "",
          es: data.manufacturer?.es || data.translations?.es?.manufacturer,
          nl: data.manufacturer?.nl,
          de: data.manufacturer?.de,
          ar: data.manufacturer?.ar,
        },
        existing.manufacturer,
      );
    }
    if (data.materials || data.translations?.en?.materials !== undefined) {
      patch.materials = await expandFromEnglish(
        {
          en: data.materials?.en || data.translations?.en?.materials || "",
          es: data.materials?.es || data.translations?.es?.materials,
          nl: data.materials?.nl,
          de: data.materials?.de,
          ar: data.materials?.ar,
        },
        existing.materials,
      );
    }

    if (data.gsm !== undefined) {
      patch.gsm = data.gsm;
    }
    if (data.shape !== undefined) {
      patch.shape = data.shape;
    }
    if (data.leadTimeDays !== undefined) {
      patch.leadTimeDays = data.leadTimeDays;
    }
    if (data.packagingNotes) {
      patch.packagingNotes = await expandFromEnglish(
        data.packagingNotes,
        existing.packagingNotes,
      );
    }
    if (data.careInstructions) {
      patch.careInstructions = await expandFromEnglish(
        data.careInstructions,
        existing.careInstructions,
      );
    }

    if (data.slug) {
      patch.slug = slugify(data.slug);
    }

    if (data.variants || (data.sku && !existing.variants?.length)) {
      const variants = await this.buildVariants({
        variants: data.variants,
        sku: data.sku,
        stock: data.stock,
        basePrice: data.basePrice,
        name: data.name,
      });
      await this.validateVariantSkus(variants, id);
      patch.variants = variants;
      if (!data.colorGalleries) {
        patch.colorGalleries = await galleriesFromVariants(variants);
      }
    }

    if (shouldTranslate || data.variants || data.images || data.colorGalleries || data.packagingNotes || data.careInstructions) {
      patch.translationPending = true;
      patch.translationRetryAt = new Date();
      patch.translationLeaseUntil = undefined;
    }
    const product = await this.productRepo.update(id, patch);
    if (!product) {
      throw new ApiError(404, "Product not found");
    }
    await destroyRemovedCloudinaryUrls(
      mediaUrlsFromProduct(existing),
      mediaUrlsFromProduct(product),
    );
    return withProductDefaults(product);
  }

  async getBestSellers(query: {
    page?: number;
    limit?: number;
    language?: PreferredLanguage;
  } = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const language = query.language ?? "en";
    const filter = await this.publicScope();
    const [data, total] = await Promise.all([
      this.productRepo.findAll(filter, {
        skip,
        limit,
        sort: { salesCount: -1, createdAt: -1 },
      }),
      this.productRepo.count(filter),
    ]);
    return {
      data: data.map((product) =>
        withProductDefaults(getLocalizedField(product, language)),
      ),
      total,
      page,
      limit,
    };
  }

  async getNewArrivals(query: {
    page?: number;
    limit?: number;
    language?: PreferredLanguage;
  } = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const language = query.language ?? "en";
    const filter = {
      $and: [await this.publicScope(), { $or: [{ isNewArrival: true }, { isNewArrival: { $exists: false } }] }],
    };
    const [data, total] = await Promise.all([
      this.productRepo.findAll(filter, {
        skip,
        limit,
        sort: { createdAt: -1 },
      }),
      this.productRepo.count(filter),
    ]);
    return {
      data: data.map((product) =>
        withProductDefaults(getLocalizedField(product, language)),
      ),
      total,
      page,
      limit,
    };
  }

  async toggleNewArrival(id: string, isNewArrival?: boolean) {
    const product = await this.productRepo.findById(id);
    if (!product) {
      throw new ApiError(404, "Product not found");
    }
    const nextValue = isNewArrival ?? !(product.isNewArrival ?? true);
    const updated = await this.productRepo.update(id, { isNewArrival: nextValue });
    if (!updated) {
      throw new ApiError(404, "Product not found");
    }
    return withProductDefaults(updated);
  }

  async bulkToggleNewArrival(ids: string[], isNewArrival: boolean) {
    const products = [];
    for (const id of ids) {
      products.push(await this.toggleNewArrival(id, isNewArrival));
    }
    return products;
  }

  async setDiscount(
    id: string,
    input: {
      type: DiscountType;
      value?: number;
      isActive?: boolean;
      startDate?: Date;
      endDate?: Date;
    },
  ) {
    const product = await this.productRepo.findById(id);
    if (!product) {
      throw new ApiError(404, "Product not found");
    }

    const type = input.type;
    const value = type === "none" ? 0 : input.value ?? 0;
    if (type === "percentage" && value > 100) {
      throw new ApiError(400, "Percentage discount cannot exceed 100");
    }

    const discountPrice = computeDiscountPrice(product.basePrice, type, value);
    if (type !== "none" && value > 0 && discountPrice >= product.basePrice) {
      throw new ApiError(400, "Discount price must be lower than the base price");
    }

    const isActive = type === "none" ? false : input.isActive ?? true;
    const discount: IProductDiscount = {
      type,
      value,
      discountPrice,
      isActive,
      startDate: input.startDate,
      endDate: input.endDate,
    };

    const updated = await this.productRepo.update(id, {
      discount,
      discountPrice: isActive && discountPrice > 0 ? discountPrice : 0,
    });
    if (!updated) {
      throw new ApiError(404, "Product not found");
    }
    return withProductDefaults(updated);
  }

  async bulkSetDiscount(
    ids: string[],
    input: {
      type: DiscountType;
      value?: number;
      isActive?: boolean;
      startDate?: Date;
      endDate?: Date;
    },
  ) {
    const products = [];
    for (const id of ids) {
      products.push(await this.setDiscount(id, input));
    }
    return products;
  }

  async deleteProduct(id: string) {
    const product = await this.productRepo.delete(id);
    if (!product) {
      throw new ApiError(404, "Product not found");
    }
    await destroyRemovedCloudinaryUrls(mediaUrlsFromProduct(product), []);
  }

  async updateStock(
    productId: string,
    sku: string,
    quantity: number,
    session?: mongoose.ClientSession,
  ) {
    const product = await this.getProductById(productId);
    const variant = product.variants.find((item) => item.sku === sku);

    if (!variant) {
      throw new ApiError(404, "Variant SKU not found");
    }

    if (variant.stock < quantity) {
      throw new ApiError(400, "Insufficient stock");
    }

    return this.productRepo.updateStock(productId, sku, -quantity, session);
  }

  private async buildVariants(data: {
    variants?: CreateProductInput["variants"] | UpdateProductInput["variants"];
    sku?: string;
    stock?: number;
    basePrice?: number;
    name?: string;
  }): Promise<IProductVariant[]> {
    if (data.variants && data.variants.length > 0) {
      return Promise.all(
        data.variants.map(async (variant, index) => {
          const colorEn = variant.colorName?.en || variant.color;
          const knownColor = colorLocaleMap(colorEn);
          const [colorName, sizeName, title, description, specifications, manufacturer, materials, images] =
            await Promise.all([
              expandFromEnglish({ ...knownColor, ...variant.colorName }, undefined, {
                fallback: colorEn,
              }),
              expandFromEnglish(
                { ...sizeLocaleMap(variant.size), ...variant.sizeName },
                undefined,
                { fallback: sizeLocaleMap(variant.size).en },
              ),
              expandFromEnglish(variant.title),
              expandFromEnglish(variant.description),
              expandFromEnglish(variant.specifications),
              expandFromEnglish(variant.manufacturer),
              expandFromEnglish(variant.materials),
              normalizeImages(variant.images ?? []),
            ]);
          return {
            size: variant.size,
            sizeName,
            color: colorEn,
            colorName,
            colorHex: variant.colorHex,
            weight: variant.weight,
            widthCm: variant.widthCm,
            heightCm: variant.heightCm,
            depthCm: variant.depthCm,
            // The old "34x60-cm" placeholder is not a size: drop it when the product is saved.
            dimensions: isPlaceholderSize(variant.dimensions) ? undefined : variant.dimensions,
            title,
            description,
            specifications,
            manufacturer,
            materials,
            stock: variant.stock,
            price: variant.price,
            sku: variant.sku,
            itemCode: variant.itemCode,
            slug: variant.slug,
            images: images.map((image) => ({
              ...image,
              color: image.color || colorEn,
            })),
            isPrimary: variant.isPrimary ?? index === 0,
            attributes: sanitizeVariantAttributes(variant.attributes),
          };
        }),
      );
    }

    if (!data.sku) {
      throw new ApiError(400, "SKU is required when variants are not provided");
    }

    if (data.basePrice === undefined) {
      throw new ApiError(400, "Price is required when variants are not provided");
    }

    return [
      {
        size: "ONE",
        sizeName: sizeLocaleMap("ONE"),
        color: "Natural",
        colorName: colorLocaleMap("Natural"),
        stock: data.stock ?? 0,
        price: data.basePrice,
        sku: data.sku,
      },
    ];
  }

  private async checkPlacement(primary: string, child?: string | null, secondary: string[] = [],
    variants?: { attributes?: Record<string, string | number | boolean> }[]) {
    const categories = await this.categoryRepo.findAll();
    const nodes = new Map(categories.map(node => [String(node._id), node]));
    for (const id of [primary, ...(child ? [child] : []), ...secondary]) {
      if (!categoryPath(id, nodes).length) throw new ApiError(400, "Category or ancestor is unavailable");
    }
    if (new Set(secondary).size !== secondary.length || secondary.includes(primary) || (child && secondary.includes(child))) {
      throw new ApiError(400, "Select distinct secondary categories");
    }
    const fields = fieldsOf(categoryPath(child || primary, nodes), new Map(categories.map(row => [row.slug, row])));
    for (const variant of variants?.length ? variants : [{}]) {
      const invalid = validateAttributeValues(fields, variant.attributes);
      if (invalid) throw new ApiError(400, "Invalid attribute: " + invalid);
    }
  }

  private async assertAssignableCategory(categoryId: string) {
    const category = await this.categoryRepo.findById(categoryId);
    if (!category || category.deletedAt) {
      throw new ApiError(400, "Category not found");
    }
    if (!category.isActive) {
      throw new ApiError(400, "Cannot assign product to an inactive category");
    }
  }

  private async assertValidSubcategory(parentId: string, subcategoryId: string) {
    const subcategory = await this.categoryRepo.findById(subcategoryId);
    if (!subcategory || subcategory.deletedAt) {
      throw new ApiError(400, "Subcategory not found");
    }
    if (!subcategory.isActive) {
      throw new ApiError(400, "Cannot assign product to an inactive subcategory");
    }
    const descendantIds = await this.categoryRepo.findDescendantIds(parentId);
    if (!descendantIds.includes(subcategoryId)) {
      throw new ApiError(
        400,
        "Selected subcategory does not belong to the selected main category",
      );
    }
  }

  private async validateVariantSkus(
    variants: IProductVariant[],
    excludeProductId?: string,
  ) {
    const skus = variants.map((variant) => variant.sku.trim().toUpperCase());
    const uniqueSkus = new Set(skus);

    if (uniqueSkus.size !== skus.length) {
      throw new ApiError(400, "Duplicate SKUs in product variants");
    }

    for (const variant of variants) {
      if (variant.price < 0) {
        throw new ApiError(400, "Price cannot be negative");
      }
      if (variant.stock < 0) {
        throw new ApiError(400, "Stock cannot be negative");
      }

      const existing = await this.productRepo.findBySku(variant.sku);
      if (existing && String(existing._id) !== excludeProductId) {
        throw new ApiError(409, `SKU already exists: ${variant.sku}`);
      }
    }
  }

  private async resolveCategoryId(value?: string): Promise<string | undefined> {
    if (!value) return undefined;
    const category = await this.categoryRepo.findByIdOrSlug(value);
    return category ? String(category._id) : undefined;
  }
}
