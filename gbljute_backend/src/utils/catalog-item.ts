import type { SupportedLocale } from "../constants/locales.js";
import { isPlaceholderSize } from "./product-shape.js";
import type {
  CatalogCategoryRef,
  CatalogItem,
  CatalogLocalized,
  CatalogSourceProduct,
  CatalogSourceVariant,
} from "../types/catalog.types.js";
import { boxCbm } from "./cbm.js";
import { setContentsSummary } from "./set-contents.js";
import { getLocalizedField } from "./language.util.js";
import {
  DEFAULT_BOX_PRICING,
  DEFAULT_VOLUME_TIERS,
  roundMoney,
  tierUnitPrice,
} from "./pricing.js";

const positive = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;

/** Locale value with graceful fallback: requested locale, then en, then es. */
export const pickLocalized = (
  map: CatalogLocalized | undefined,
  language: SupportedLocale,
): string =>
  map?.[language]?.trim() || map?.en?.trim() || map?.es?.trim() || "";

const imageUrl = (image: string | { url?: string } | undefined | null): string =>
  typeof image === "string" ? image : (image?.url ?? "");

export const categoryRefFrom = (
  value: unknown,
  language: SupportedLocale,
): CatalogCategoryRef | null => {
  if (!value || typeof value !== "object") return null;
  const record = value as {
    _id?: unknown;
    slug?: string;
    name?: string;
    translations?: Partial<Record<string, { name?: string }>>;
  };
  if (!record.slug) return null;
  const name =
    record.translations?.[language]?.name?.trim() ||
    record.translations?.en?.name?.trim() ||
    record.name ||
    record.slug;
  return { id: String(record._id ?? ""), slug: record.slug, name };
};

const dimensionLabel = (variant: CatalogSourceVariant): string => {
  const dims = [variant.widthCm, variant.heightCm, variant.depthCm].filter(
    (value): value is number => positive(value) > 0,
  );
  if (dims.length >= 2) return `${dims.join(" x ")} cm`;
  const raw = isPlaceholderSize(variant.dimensions) ? "" : variant.dimensions?.trim();
  // Stored slugs look like "30x40-cm"; show them as "30x40 cm".
  return raw ? raw.replace(/-/g, " ").replace(/\s+/g, " ") : "";
};

const roundCbm = (value: number): number => Number(value.toFixed(4));

/**
 * Maps a raw product document to the buyer-safe catalogue shape.
 * Pure function (no I/O) so it can be unit-tested in isolation.
 */
export function toCatalogItem(
  source: CatalogSourceProduct,
  language: SupportedLocale,
): CatalogItem {
  const localized = getLocalizedField(source, language);
  const variants = source.variants ?? [];
  const primary = variants.find((item) => item.isPrimary) ?? variants[0];

  const productImages = (source.images ?? []).map(imageUrl).filter(Boolean);
  const variantImages = variants
    .flatMap((variant) => (variant.images ?? []).map(imageUrl))
    .filter(Boolean);
  const images = [...new Set([...productImages, ...variantImages])].slice(0, 6);

  const dimensions = [...new Set(variants.map(dimensionLabel).filter(Boolean))];

  const colorMap = new Map<string, { name: string; hex?: string }>();
  for (const variant of variants) {
    const key = (variant.color ?? "").trim();
    if (!key || colorMap.has(key.toLowerCase())) continue;
    colorMap.set(key.toLowerCase(), {
      name: pickLocalized(variant.colorName, language) || key,
      ...(variant.colorHex ? { hex: variant.colorHex } : {}),
    });
  }

  const basePrice = roundMoney(source.basePrice);
  const onSale = Boolean(
    source.discountPrice &&
      source.discountPrice > 0 &&
      source.discountPrice < source.basePrice,
  );
  const unitPrice = onSale ? roundMoney(source.discountPrice as number) : basePrice;
  const tiers = [
    ...(source.volumeTiers?.length ? source.volumeTiers : DEFAULT_VOLUME_TIERS),
  ]
    .sort((a, b) => a.minQty - b.minQty)
    .map((tier) => ({
      minQty: tier.minQty,
      maxQty: tier.maxQty ?? null,
      discountPct: tier.discountPct || 0,
      unitPrice: tierUnitPrice(unitPrice, tier),
    }));

  const unitsPerBox = positive(source.unitsPerBox) || DEFAULT_BOX_PRICING.unitsPerBox;
  const box = source.boxSize;
  const cartonCm =
    box && positive(box.length) && positive(box.width) && positive(box.height)
      ? {
          length: positive(box.length),
          width: positive(box.width),
          height: positive(box.height),
        }
      : null;
  const cbmPerUnit = positive(source.cbmPerUnit);

  const slugPath = source.slugPath || source.slug || "";
  const slug =
    source.slug ||
    (slugPath.includes("/") ? slugPath.slice(slugPath.lastIndexOf("/") + 1) : slugPath);
  const stamp = source.updatedAt ?? source.createdAt;

  return {
    id: String(source._id ?? ""),
    slug,
    slugPath: slugPath || slug,
    itemCode: (source.itemCode || source.sku || "").toString().trim().toUpperCase(),
    name: localized.name || source.name,
    description: localized.description || source.description || "",
    category: categoryRefFrom(source.category, language),
    subcategory: categoryRefFrom(source.subcategory, language),
    image: images[0] ?? "",
    images,
    unitType: source.unitType ?? "piece",
    setSummary: source.unitType === "set" ? setContentsSummary(source.setContents, language) : "",
    dimensions,
    weight: positive(primary?.weight) || null,
    gsm: positive(source.gsm) || null,
    materials: pickLocalized(source.materials, language),
    specifications: pickLocalized(source.specifications, language),
    colors: [...colorMap.values()],
    moq: positive(source.minimumOrderQty) || 1,
    leadTimeDays: positive(source.leadTimeDays) || null,
    hsCode: (source.hsCode ?? "").trim(),
    countryOfOrigin: source.countryOfOrigin?.trim() || "Bangladesh",
    careInstructions: pickLocalized(source.careInstructions, language),
    packaging: {
      unitsPerBox,
      cartonCm,
      cbmPerUnit,
      cbmPerCarton: roundCbm(boxCbm(box, unitsPerBox, cbmPerUnit)),
      notes: pickLocalized(source.packagingNotes, language),
      containerCapacity: {
        twentyFoot: positive(source.containerCapacity?.twentyFoot),
        fortyFoot: positive(source.containerCapacity?.fortyFoot),
      },
    },
    price: { currency: "EUR", basePrice, unitPrice, onSale, tiers },
    isCustomizable: Boolean(source.isCustomizable),
    isNewArrival: source.isNewArrival ?? false,
    updatedAt: stamp ? new Date(stamp).toISOString() : "",
  };
}
