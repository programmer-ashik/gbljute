/**
 * How a product's size is written, by shape (same rules as the website's
 * gbljute_front/src/utils/productShape.ts):
 *   round  Ø 33 × H 30 cm        (diameter is stored in Width)
 *   box    L 40 × W 30 × H 25 cm (Width × Depth × Height)
 *   bag    W 34 × H 60 × G 12 cm (gusset is stored in Depth)
 *   flat   60 × 90 cm            (rugs, mats: Width × Height)
 * Only stored sizes are shown; nothing is filled in.
 */

import type { SupportedLocale } from "../constants/locales.js";
import type { ProductShape } from "../models/product.model.js";

export interface SizeCm { w?: number; h?: number; d?: number }

/** The admin's choice, or a default from the category path slugs. */
export function productShape(shape: ProductShape | null | undefined, categorySlugs: string[]): ProductShape {
  if (shape) return shape;
  const slugs = categorySlugs.join(" ").toLowerCase();
  if (/rug|mat\b|mats|placemat|coaster|runner|floor/.test(slugs)) return "flat";
  if (/tray/.test(slugs)) return "box";
  if (/bag|sack|pouch|tote|\bwine|bottle|packaging|clutch|handbag/.test(slugs)) return "bag";
  if (/sea-?grass|basket|planter|bucket/.test(slugs)) return "round";
  return "box";
}

/**
 * Until 2026-12-18 the product form saved "34x60 cm" (stored as "34x60-cm") as a
 * variant's size when none was entered. It is not a real size: treat it as empty.
 */
export const isPlaceholderSize = (text?: string | null) =>
  /^\s*(?:D:)?\s*34\s*[x×]\s*60[\s-]*(?:\(?cm\)?)?\s*$/i.test(text ?? "");

/** Stored numbers, or a text like "D:34x60" / "40 × 30 × 25 cm". */
export function sizeOf(item?: { widthCm?: number | null; heightCm?: number | null; depthCm?: number | null; dimensions?: string | null } | null): SizeCm {
  if (!item) return {};
  const positive = (value?: number | null) => (typeof value === "number" && value > 0 ? value : undefined);
  const stored = { w: positive(item.widthCm), h: positive(item.heightCm), d: positive(item.depthCm) };
  if (stored.w || stored.h || stored.d) return stored;
  if (isPlaceholderSize(item.dimensions)) return {};
  const numbers = (item.dimensions ?? "").replace(/(\d),(\d)/g, "$1.$2").match(/\d+(?:\.\d+)?/g)?.map(Number).filter(n => n > 0);
  return numbers?.length ? { w: numbers[0], h: numbers[1], d: numbers[2] } : {};
}

const LETTERS: Record<SupportedLocale, { h: string; l: string; w: string; g: string }> = {
  en: { h: "H", l: "L", w: "W", g: "G" },
  es: { h: "Al", l: "La", w: "An", g: "F" },
  nl: { h: "H", l: "L", w: "B", g: "Z" },
  de: { h: "H", l: "L", w: "B", g: "S" },
  ar: { h: "ارتفاع", l: "طول", w: "عرض", g: "جانب" },
};

const LABELS: Record<SupportedLocale, Record<ProductShape, string>> = {
  en: { round: "Diameter × height", box: "Size (L × W × H)", bag: "Bag size (W × H × gusset)", flat: "Size (W × L)" },
  es: { round: "Diámetro × alto", box: "Medidas (La × An × Al)", bag: "Medidas del bolso (An × Al × fuelle)", flat: "Medidas (An × La)" },
  nl: { round: "Diameter × hoogte", box: "Afmetingen (L × B × H)", bag: "Tasmaat (B × H × zijvouw)", flat: "Afmetingen (B × L)" },
  de: { round: "Durchmesser × Höhe", box: "Maße (L × B × H)", bag: "Taschengröße (B × H × Seitenfalte)", flat: "Maße (B × L)" },
  ar: { round: "القطر × الارتفاع", box: "المقاس (الطول × العرض × الارتفاع)", bag: "مقاس الحقيبة (العرض × الارتفاع × الجانب)", flat: "المقاس (العرض × الطول)" },
};

/** The column or line label, e.g. "Diameter × height". */
export const shapeSizeLabel = (shape: ProductShape, language: SupportedLocale) => (LABELS[language] ?? LABELS.en)[shape];

/** "Ø 33 × H 30 cm" and so on; "" when no size is stored. Western digits everywhere, as in the rest of the catalogue; decimal comma in es, nl and de. */
export function formatShapeSize(shape: ProductShape, size: SizeCm, language: SupportedLocale): string {
  const letters = LETTERS[language] ?? LETTERS.en;
  const number = (value: number) => String(Math.round(value * 10) / 10).replace(".", ["es", "nl", "de"].includes(language) ? "," : ".");
  const part = (letter: string, value?: number) => (value ? `${letter} ${number(value)}` : "");
  let parts: string[];
  if (shape === "round") {
    const diameter = size.w ?? size.d;
    parts = [diameter ? `Ø ${number(diameter)}` : "", part(letters.h, size.h)];
  } else if (shape === "bag") {
    parts = [part(letters.w, size.w), part(letters.h, size.h), part(letters.g, size.d)];
  } else if (shape === "flat") {
    parts = [size.w, size.h].map(value => (value ? number(value) : ""));
  } else {
    parts = [part(letters.l, size.w), part(letters.w, size.d), part(letters.h, size.h)];
  }
  const shown = parts.filter(Boolean);
  return shown.length ? `${shown.join(" × ")} cm` : "";
}
