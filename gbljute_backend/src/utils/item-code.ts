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
