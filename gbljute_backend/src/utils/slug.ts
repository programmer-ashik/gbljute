import { createHash, randomBytes } from "node:crypto";

export const slugify = (value: string): string =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 200);

export const SIZE_SLUG_DIMENSIONS: Record<string, string> = {
  S: "30x40 cm",
  M: "35x48 cm",
  L: "40x58 cm",
  XL: "45x65 cm",
  ONE: "34x60 cm",
};

export const RESERVED_PRODUCT_SLUGS = new Set([
  "products",
  "product",
  "cart",
  "checkout",
  "login",
  "register",
  "orders",
  "privacy",
  "wholesale",
  "blog",
  "contact",
  "api",
  "account",
  "search",
  "catalog",
  "catalogue",
]);

const hyphenateCm = (value: string): string =>
  slugify(value.replace(/(\d)\s*cm\b/gi, "$1 cm"));

export const shortSlugHash = (seed?: string): string =>
  seed
    ? createHash("sha1").update(seed).digest("hex").slice(0, 6)
    : randomBytes(3).toString("hex");

export const variantDimensionSlug = (input?: {
  dimensions?: string;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  size?: string;
}): string => {
  if (input?.dimensions) return hyphenateCm(input.dimensions);
  if (input?.widthCm && input?.heightCm) {
    const depth = input.depthCm ? `x${input.depthCm}` : "";
    return hyphenateCm(`${input.widthCm}x${input.heightCm}${depth} cm`);
  }
  if (input?.size && SIZE_SLUG_DIMENSIONS[input.size]) {
    return hyphenateCm(SIZE_SLUG_DIMENSIONS[input.size]);
  }
  return "";
};

export const buildProductLeafSlug = (input: {
  title: string;
  color?: string;
  size?: string;
  dimensions?: string;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
}): string => {
  const dimension = variantDimensionSlug(input);
  return [slugify(input.title), slugify(input.color ?? ""), dimension]
    .filter(Boolean)
    .join("-")
    .slice(0, 180);
};

export const buildProductSlugPath = (input: {
  categorySlug?: string;
  subcategorySlug?: string;
  leaf: string;
}): string =>
  [slugify(input.categorySlug ?? ""), slugify(input.subcategorySlug ?? ""), slugify(input.leaf)]
    .filter(Boolean)
    .join("/");
