export function categoryCodeFromSlug(slug?: string | null, name?: string | null): string {
  const source = (slug || name || "GEN").toUpperCase().replace(/[^A-Z0-9]+/g, "");
  return (source.slice(0, 6) || "GEN").padEnd(3, "X");
}

export function formatItemCode(categoryCode: string, year: number, seq: number): string {
  const code = categoryCodeFromSlug(categoryCode);
  const padded = String(Math.max(1, seq)).padStart(3, "0");
  return `GBL-${code}-${year}-${padded}`;
}

export function parseItemCodeSeq(itemCode: string, categoryCode: string, year: number): number | null {
  const expected = `GBL-${categoryCodeFromSlug(categoryCode)}-${year}-`;
  if (!itemCode.toUpperCase().startsWith(expected)) return null;
  const seq = Number(itemCode.slice(expected.length));
  return Number.isInteger(seq) && seq > 0 ? seq : null;
}
import { Product } from "../models/product.model.js";

/** New catalogue codes: four letters, three digits, optional two-letter variant. */
export async function generateItemCode({ categoryCode, itemCode, lastSeq, variantCode }: {
  categoryCode: string;
  itemCode: string;
  lastSeq: number;
  variantCode?: string;
}): Promise<string> {
  const category = categoryCode.toUpperCase();
  const item = itemCode.toUpperCase();
  const variant = variantCode?.toUpperCase();
  if (!/^[A-Z]{2}$/.test(category) || !/^[A-Z]{2}$/.test(item) ||
      (variant !== undefined && !/^[A-Z]{2}$/.test(variant)) ||
      !Number.isInteger(lastSeq) || lastSeq < 0) {
    throw new Error("Invalid item code components");
  }
  for (let sequence = lastSeq + 1; sequence <= 999; sequence++) {
    const code = `${category}${item}-${String(sequence).padStart(3, "0")}${variant ? `-${variant}` : ""}`;
    if (!await Product.exists({ itemCode: new RegExp(`^${code}$`, "i") })) return code;
  }
  throw new Error("Item code sequence is exhausted");
}
