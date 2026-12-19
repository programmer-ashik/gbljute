/**
 * Spreadsheet product import: turns rows from the admin's Excel template into
 * create-product bodies. One row is one variant; rows that share a
 * "Product group" become one product. Empty cells stay empty: nothing here
 * fills in sizes, weights or prices that the sheet does not give.
 */

import { DEFAULT_BOX_PRICING } from "./pricing.js";

export type ImportRowValues = Record<string, string>;

/** Column keys, as produced by normalizeImportHeader from the template's headers. */
export const IMPORT_COLUMNS = [
  "group", "name", "description", "category", "subcategory", "materials", "gsm", "shape", "specifications",
  "price", "moq", "unittype", "setpieces", "nestedset", "unitspercarton", "cartonl", "cartonw", "cartonh", "cbmpercarton",
  "hscode", "countryoforigin", "customizable", "volumediscounts",
  "sku", "colour", "colourhex", "sizecode", "width", "height", "depth", "weight", "variantprice", "stock", "photos",
] as const;
export type ImportColumn = (typeof IMPORT_COLUMNS)[number];

const HEADER_ALIASES: Record<string, ImportColumn> = {
  productgroup: "group", productname: "name", color: "colour", colorhex: "colourhex", colourcode: "colourhex",
  size: "sizecode", widthcm: "width", heightcm: "height", depthcm: "depth", weightg: "weight",
  priceeur: "price", variantpriceeur: "variantprice", photo: "photos", images: "photos", image: "photos",
  setcontents: "setpieces", nested: "nestedset", origin: "countryoforigin", hs: "hscode",
  cartoncbm: "cbmpercarton", cbm: "cbmpercarton", fabricweight: "gsm",
};

/** "Carton L (cm)" -> "cartonl", "Price (EUR)*" -> "price". */
export function normalizeImportHeader(header: string): ImportColumn | null {
  const key = header.toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
  if ((IMPORT_COLUMNS as readonly string[]).includes(key)) return key as ImportColumn;
  return HEADER_ALIASES[key] ?? null;
}

export class ImportRowError extends Error {}

const text = (value: string | undefined) => (value ?? "").trim();

/** Accepts "12.5" and "12,5"; empty gives undefined. */
export function importNumber(value: string | undefined, label: string, { integer = false, min = 0 } = {}): number | undefined {
  const raw = text(value).replace(/\s/g, "");
  if (!raw) return undefined;
  const normalized = /^-?\d+,\d+$/.test(raw) ? raw.replace(",", ".") : raw;
  const number = Number(normalized);
  if (!Number.isFinite(number)) throw new ImportRowError(`${label} is not a number: "${raw}"`);
  if (integer && !Number.isInteger(number)) throw new ImportRowError(`${label} must be a whole number`);
  if (number < min) throw new ImportRowError(`${label} must be at least ${min}`);
  return number;
}

const positive = (value: string | undefined, label: string, integer = false) => {
  const number = importNumber(value, label, { integer });
  if (number === 0) return undefined;
  return number;
};

export function importYesNo(value: string | undefined, label: string): boolean | undefined {
  const raw = text(value).toLowerCase();
  if (!raw) return undefined;
  if (["yes", "y", "true", "1", "si", "sí", "ja"].includes(raw)) return true;
  if (["no", "n", "false", "0", "nee", "nein"].includes(raw)) return false;
  throw new ImportRowError(`${label}: write yes or no`);
}

const PIECE_NAMES: Record<string, "large" | "medium" | "small" | "extraSmall" | "piece"> = {
  l: "large", large: "large", m: "medium", medium: "medium", s: "small", small: "small",
  xs: "extraSmall", extrasmall: "extraSmall", piece: "piece", pieces: "piece", pc: "piece", pcs: "piece",
};

export type ImportSetPiece = {
  name: "large" | "medium" | "small" | "extraSmall" | "piece" | "custom";
  label?: string;
  quantity: number;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  weightKg?: number;
};

/**
 * "1 L 40x30x25 1.2kg; 1 M 33x25x21; 6 Placemat 45x32x0.5"
 * quantity, then a name (L, M, S, XS, piece, or any own name), then optional W×H×D cm and kg.
 */
export function parseSetPieces(value: string): ImportSetPiece[] {
  const parts = value.split(/[;\n]+/).map((part) => part.trim()).filter(Boolean);
  if (!parts.length) throw new ImportRowError("Set pieces: list the pieces, e.g. 1 L 40x30x25; 1 M 33x25x21");
  return parts.map((part) => {
    let rest = part.replace(/\s+/g, " ");
    const quantityMatch = rest.match(/^(\d+)\s*[x×]?\s+/i);
    if (!quantityMatch) throw new ImportRowError(`Set pieces: start "${part}" with a quantity, e.g. 1 L`);
    const quantity = Number(quantityMatch[1]);
    rest = rest.slice(quantityMatch[0].length);
    const piece: ImportSetPiece = { name: "piece", quantity };
    const weight = rest.match(/(\d+(?:[.,]\d+)?)\s*kg\b/i);
    if (weight) {
      piece.weightKg = Number(weight[1]!.replace(",", "."));
      rest = rest.replace(weight[0], " ");
    }
    const size = rest.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)(?:\s*[x×]\s*(\d+(?:[.,]\d+)?))?\s*(?:cm)?/i);
    if (size) {
      piece.widthCm = Number(size[1]!.replace(",", "."));
      piece.heightCm = Number(size[2]!.replace(",", "."));
      if (size[3]) piece.depthCm = Number(size[3].replace(",", "."));
      rest = rest.replace(size[0], " ");
    }
    const name = rest.trim();
    if (!name) throw new ImportRowError(`Set pieces: give "${part}" a name, e.g. L, M, S or Placemat`);
    const known = PIECE_NAMES[name.toLowerCase().replace(/[^a-z]/g, "")];
    if (known) piece.name = known;
    else {
      piece.name = "custom";
      piece.label = name.slice(0, 60);
    }
    return piece;
  });
}

const PHOTO_SPLIT = /[\n,;]+/;
export const splitPhotos = (value: string | undefined) => text(value).split(PHOTO_SPLIT).map((item) => item.trim()).filter(Boolean);

/** Placeholder the admin uses for matched local photo files while validating. Never saved. */
export const PENDING_PHOTO_HOST = "pending-upload.invalid";
export const isPendingPhoto = (url: string) => {
  try {
    return new URL(url).hostname === PENDING_PHOTO_HOST;
  } catch {
    return false;
  }
};

/** Placeholder code that the create-product logic replaces with the category's next item code. */
export const AUTO_CODE = "AUTO-000";

export type ImportGroup = { rows: { row: number; values: ImportRowValues }[]; label: string };

/** Rows with the same "Product group" become one product; a row without a group is its own product. */
export function groupImportRows(rows: { row: number; values: ImportRowValues }[]): ImportGroup[] {
  const groups = new Map<string, ImportGroup>();
  for (const entry of rows) {
    const group = text(entry.values.group);
    const key = group ? `g:${group.toLowerCase()}` : `r:${entry.row}`;
    const existing = groups.get(key);
    if (existing) existing.rows.push(entry);
    else groups.set(key, { rows: [entry], label: group || text(entry.values.name) || `Row ${entry.row}` });
  }
  return [...groups.values()];
}

/** First non-empty value of a product-level column across the group's rows. */
const pick = (group: ImportGroup, column: ImportColumn) =>
  group.rows.map(({ values }) => text(values[column])).find(Boolean) ?? "";

export type CategoryIds = { category: string; subcategory?: string };

/**
 * Builds the create-product body for one group. Category names are already
 * resolved to ids by the caller. Throws ImportRowError with a readable message.
 */
export function buildImportProduct(group: ImportGroup, categories: CategoryIds) {
  const name = pick(group, "name");
  if (name.length < 2) throw new ImportRowError("Product name is required (at least 2 characters)");
  const price = positive(pick(group, "price"), "Price");
  if (!price) throw new ImportRowError("Price (EUR) is required and must be above 0");
  const description = pick(group, "description");
  if (description && description.length < 10) throw new ImportRowError("Description must be at least 10 characters, or left empty");

  const unitTypeRaw = pick(group, "unittype").toLowerCase();
  const unitType = unitTypeRaw ? (["piece", "set", "dozen"].includes(unitTypeRaw) ? unitTypeRaw as "piece" | "set" | "dozen" : null) : undefined;
  if (unitType === null) throw new ImportRowError("Unit type must be piece, set or dozen");
  const setText = pick(group, "setpieces");
  if (unitType === "set" && !setText) throw new ImportRowError("Unit type is set: fill in Set pieces, e.g. 1 L 40x30x25; 1 M 33x25x21");
  if (setText && unitType !== "set") throw new ImportRowError("Set pieces are filled in, so Unit type must be set");
  const setContents = unitType === "set"
    ? { nested: importYesNo(pick(group, "nestedset"), "Nested set") ?? false, pieces: parseSetPieces(setText) }
    : undefined;

  const box = (["cartonl", "cartonw", "cartonh"] as const).map((column) => positive(pick(group, column), "Carton size"));
  if (box.some(Boolean) && !box.every(Boolean)) throw new ImportRowError("Carton size: fill in L, W and H, or leave all three empty");
  const unitsPerCarton = positive(pick(group, "unitspercarton"), "Units per carton", true);
  const cartonCbm = positive(pick(group, "cbmpercarton"), "CBM per carton");
  if (cartonCbm && !unitsPerCarton) throw new ImportRowError("CBM per carton needs Units per carton, to work out the CBM of one unit");
  if (cartonCbm && cartonCbm > 5) throw new ImportRowError("CBM per carton looks too large (more than 5 m³)");
  const customizable = importYesNo(pick(group, "customizable"), "Customizable");
  const volumeDiscounts = importYesNo(pick(group, "volumediscounts"), "Volume discounts");
  const hsCode = pick(group, "hscode");
  const gsm = positive(pick(group, "gsm"), "GSM");
  const shapeRaw = pick(group, "shape").toLowerCase();
  const shape = shapeRaw ? (["round", "box", "bag", "flat"].includes(shapeRaw) ? shapeRaw as "round" | "box" | "bag" | "flat" : null) : undefined;
  if (shape === null) throw new ImportRowError("Shape must be round, box, bag or flat, or empty to use the category default");
  if (gsm && gsm > 5000) throw new ImportRowError("GSM looks too large (more than 5000 g/m²)");
  if (hsCode && (hsCode.length < 4 || hsCode.length > 12)) throw new ImportRowError("HS code must be 4 to 12 characters");

  const multi = group.rows.length > 1 || group.rows.some(({ values }) => text(values.colour));
  const variants = multi
    ? group.rows.map(({ row, values }) => {
        const colour = text(values.colour);
        if (!colour) throw new ImportRowError(`Row ${row}: Colour is required when a product has several rows or colours`);
        const sizeCode = (text(values.sizecode) || "ONE").toUpperCase();
        if (!["S", "M", "L", "XL", "ONE"].includes(sizeCode)) throw new ImportRowError(`Row ${row}: Size code must be S, M, L, XL or ONE`);
        const sku = text(values.sku);
        const photos = splitPhotos(values.photos);
        return {
          size: sizeCode as "S" | "M" | "L" | "XL" | "ONE",
          color: colour,
          ...(text(values.colourhex) ? { colorHex: text(values.colourhex) } : {}),
          widthCm: positive(values.width, `Row ${row}: Width`),
          heightCm: positive(values.height, `Row ${row}: Height`),
          depthCm: positive(values.depth, `Row ${row}: Depth`),
          weight: positive(values.weight, `Row ${row}: Weight`),
          price: positive(values.variantprice, `Row ${row}: Variant price`) ?? price,
          stock: importNumber(values.stock, `Row ${row}: Stock`, { integer: true }) ?? 0,
          sku: sku || AUTO_CODE,
          ...(sku ? {} : { itemCode: AUTO_CODE }),
          ...(photos.length ? { images: photos } : {}),
          isPrimary: row === group.rows[0]!.row,
        };
      })
    : undefined;

  const first = group.rows[0]!.values;
  const images = [...new Set(group.rows.flatMap(({ values }) => splitPhotos(values.photos)))];
  if (!images.length) throw new ImportRowError("Add at least one photo (a file name from the photo folder, or a link)");

  return {
    name,
    ...(description ? { description } : {}),
    category: categories.category,
    ...(categories.subcategory ? { subcategory: categories.subcategory } : {}),
    images,
    basePrice: price,
    sku: text(first.sku) || AUTO_CODE,
    stock: multi ? undefined : importNumber(first.stock, "Stock", { integer: true }) ?? 0,
    ...(multi ? { variants } : {
      widthCm: positive(first.width, "Width"),
      heightCm: positive(first.height, "Height"),
      depthCm: positive(first.depth, "Depth"),
      weight: positive(first.weight, "Weight"),
    }),
    ...(pick(group, "materials") ? { materials: { en: pick(group, "materials") } } : {}),
    ...(gsm ? { gsm } : {}),
    ...(shape ? { shape } : {}),
    ...(pick(group, "specifications") ? { specifications: { en: pick(group, "specifications") } } : {}),
    ...(unitType ? { unitType } : {}),
    ...(setContents ? { setContents } : {}),
    minimumOrderQty: positive(pick(group, "moq"), "MOQ", true),
    unitsPerBox: unitsPerCarton,
    ...(cartonCbm && unitsPerCarton ? { cbmPerUnit: Number((cartonCbm / unitsPerCarton).toFixed(6)) } : {}),
    ...(box.every(Boolean) ? { boxSize: { length: box[0]!, width: box[1]!, height: box[2]! } } : {}),
    ...(hsCode ? { hsCode } : {}),
    ...(pick(group, "countryoforigin") ? { countryOfOrigin: pick(group, "countryoforigin") } : {}),
    // "no": one 0% tier for every quantity (an empty list would fall back to
    // the shop's default tiers) and no extra discount for a full carton.
    ...(volumeDiscounts === false
      ? {
          volumeTiers: [{ minQty: 1, maxQty: null, discountPct: 0 }],
          boxPricing: { unitsPerBox: unitsPerCarton ?? DEFAULT_BOX_PRICING.unitsPerBox, extraDiscountPct: 0 },
        }
      : {}),
    ...(customizable === undefined ? {} : { isCustomizable: customizable, customization: { enabled: customizable } }),
    lifecycle: "draft" as const,
    sourceLanguage: "en" as const,
  };
}
