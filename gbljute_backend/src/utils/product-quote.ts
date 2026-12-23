import type { IProduct, IProductImage, IProductVariant } from "../models/product.model.js";
import { isPlaceholderSize } from "./product-shape.js";

type QuoteProduct = {
  images?: Array<string | IProductImage>;
  materials?: IProduct["materials"];
  translations?: IProduct["translations"];
  variants?: IProductVariant[];
  unitsPerBox?: number;
  boxPricing?: { unitsPerBox?: number };
  containerCapacity?: { fortyFoot?: number };
};

const loc = (value: unknown): string => {
  if (!value) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "object") {
    const map = value as Record<string, string | undefined>;
    return (map.en || map.es || map.nl || map.de || map.ar || "").trim();
  }
  return "";
};

const primaryVariant = (product: QuoteProduct): IProductVariant | undefined =>
  product.variants?.find((item) => item.isPrimary) ?? product.variants?.[0];

export const productImageUrl = (product: QuoteProduct): string | undefined => {
  const image = product.images?.[0];
  if (!image) return undefined;
  return typeof image === "string" ? image : image.url;
};

export const productMaterialsText = (product: QuoteProduct): string => {
  const fromRoot = loc(product.materials);
  if (fromRoot) return fromRoot;
  const en = product.translations?.en?.materials;
  return loc(en);
};

export const productItemSizeText = (product: QuoteProduct): string => {
  const variant = primaryVariant(product);
  if (!variant) return "";
  if (variant.dimensions?.trim() && !isPlaceholderSize(variant.dimensions)) return variant.dimensions.trim();
  const parts = [variant.widthCm, variant.heightCm, variant.depthCm].filter(
    (value) => value != null && Number(value) > 0,
  );
  if (!parts.length) return "";
  return `${parts.join("×")} cm`;
};

export const productQuoteSnapshot = (product: QuoteProduct) => ({
  image: productImageUrl(product),
  materials: productMaterialsText(product) || undefined,
  itemSize: productItemSizeText(product) || undefined,
  unitsPerCtn: product.unitsPerBox ?? product.boxPricing?.unitsPerBox,
  fortyHqCapacity: product.containerCapacity?.fortyFoot,
});
