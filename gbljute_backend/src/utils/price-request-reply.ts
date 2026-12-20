import ExcelJS from "exceljs";

/**
 * Reads a factory's filled price-request Excel and checks it against the request.
 * Columns are found by their header text, rows by the hidden line ID (or the ref code
 * when a factory copied the data into a new file), so moved columns or sorted rows
 * still read correctly.
 */

export interface ReplyPrice {
  qty: number;
  price: number;
}

/** One line of a factory's reply. Empty fields are left out. */
export interface ReplyLineValues {
  prices: ReplyPrice[];
  moq?: number;
  leadTimeDays?: number;
  samplePrice?: number;
  sampleDays?: number;
  pcsPerCarton?: number;
  cartonLengthCm?: number;
  cartonWidthCm?: number;
  cartonHeightCm?: number;
  cartonGrossKg?: number;
  monthlyCapacity?: number;
  validUntil?: Date;
  remarks?: string;
}

export interface ParsedRow extends ReplyLineValues {
  row: number;
  lineId?: string;
  refCode?: string;
  /** Cells we could not read as numbers or dates, by header. */
  unreadable: string[];
}

export interface ParsedReplyFile {
  meta: { requestId: string; supplierId: string; number: string } | null;
  tiers: number[];
  rows: ParsedRow[];
}

const FIELD_HEADERS: Array<{ field: keyof Omit<ReplyLineValues, "prices">; match: RegExp; kind: "decimal" | "whole" | "date" | "text" }> = [
  { field: "moq", match: /^moq\b/i, kind: "whole" },
  { field: "leadTimeDays", match: /lead\s*time/i, kind: "whole" },
  { field: "samplePrice", match: /^sample\s*price/i, kind: "decimal" },
  { field: "sampleDays", match: /^sample\s*time/i, kind: "whole" },
  { field: "pcsPerCarton", match: /pcs\s*per\s*carton/i, kind: "whole" },
  { field: "cartonLengthCm", match: /carton\s*length/i, kind: "decimal" },
  { field: "cartonWidthCm", match: /carton\s*width/i, kind: "decimal" },
  { field: "cartonHeightCm", match: /carton\s*height/i, kind: "decimal" },
  { field: "cartonGrossKg", match: /carton\s*gross/i, kind: "decimal" },
  { field: "monthlyCapacity", match: /monthly\s*capacity/i, kind: "whole" },
  { field: "validUntil", match: /valid\s*until/i, kind: "date" },
  { field: "remarks", match: /^remarks?$/i, kind: "text" },
];

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The plain value of a cell: formula results, rich text and hyperlinks flattened. */
function plain(value: ExcelJS.CellValue): string | number | Date | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" || typeof value === "string" || value instanceof Date) return value;
  if (typeof value === "boolean") return null;
  if (typeof value === "object") {
    if ("result" in value) return plain(value.result as ExcelJS.CellValue);
    if ("richText" in value) return value.richText.map((part) => part.text).join("");
    if ("text" in value) return String(value.text);
    if ("error" in value) return null;
  }
  return null;
}

/** "1.20", "$1.20", "1,20", "1,250", "USD 2" → number. Undefined when empty, NaN when unreadable. */
export function readNumber(value: ExcelJS.CellValue): number | undefined {
  const raw = plain(value);
  if (raw === null) return undefined;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : Number.NaN;
  if (raw instanceof Date) return Number.NaN;
  let text = raw.trim().replace(/usd|us\$|\$|pcs|pc|days?|kg|cm/gi, "").replace(/\s+/g, "");
  if (!text || text === "-" || text === "—") return undefined;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) text = text.replace(/,/g, ""); // 1,250 or 1,250.50
  else if (/^\d+,\d{1,2}$/.test(text)) text = text.replace(",", "."); // 1,20
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : Number.NaN;
}

/** Excel dates, "31/03/2027", "2027-03-31", "31 Mar 2027" → Date (UTC). Undefined when empty, null when unreadable. */
export function readDate(value: ExcelJS.CellValue): Date | undefined | null {
  const raw = plain(value);
  if (raw === null) return undefined;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === "number") {
    // An Excel serial date that was typed into a text cell.
    return raw > 30000 && raw < 80000 ? new Date(Date.UTC(1899, 11, 30) + raw * 86_400_000) : null;
  }
  const text = raw.trim();
  if (!text) return undefined;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (m) return valid(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(text);
  if (m) return valid(year(m[3]!), Number(m[2]), Number(m[1])); // day first, as used in Bangladesh and Europe
  m = /^(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{2,4})$/i.exec(text);
  if (m) {
    const month = MONTHS.indexOf(m[2]!.toLowerCase()) + 1;
    return month ? valid(year(m[3]!), month, Number(m[1])) : null;
  }
  return null;
}
const year = (text: string) => (text.length === 2 ? 2000 + Number(text) : Number(text));
const valid = (y: number, mo: number, d: number) => {
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? date : null;
};

const text = (value: ExcelJS.CellValue) => {
  const raw = plain(value);
  return raw === null ? "" : raw instanceof Date ? raw.toISOString().slice(0, 10) : String(raw).trim();
};

export async function parseReplyWorkbook(buffer: Buffer): Promise<ParsedReplyFile> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  } catch {
    throw new ReplyFileError("This is not an Excel (.xlsx) file, or it is damaged.");
  }
  const metaSheet = workbook.getWorksheet("meta");
  const meta = metaSheet && text(metaSheet.getCell("A1").value) === "price-request"
    ? { requestId: text(metaSheet.getCell("A2").value), supplierId: text(metaSheet.getCell("A3").value), number: text(metaSheet.getCell("A4").value) }
    : null;

  // The sheet with a "Ref code" header; usually "Price request".
  let found: { sheet: ExcelJS.Worksheet; headerRow: number } | null = null;
  const sheets = [workbook.getWorksheet("Price request"), ...workbook.worksheets].filter(Boolean) as ExcelJS.Worksheet[];
  for (const sheet of sheets) {
    for (let r = 1; r <= Math.min(sheet.rowCount, 20) && !found; r += 1) {
      const row = sheet.getRow(r);
      for (let c = 1; c <= Math.min(row.cellCount, 60); c += 1) {
        if (/^ref\s*code$/i.test(text(row.getCell(c).value))) { found = { sheet, headerRow: r }; break; }
      }
    }
    if (found) break;
  }
  if (!found) throw new ReplyFileError('Could not find the price table: no "Ref code" column in the file.');

  const { sheet, headerRow } = found;
  const header = sheet.getRow(headerRow);
  const columns = new Map<number, { kind: "price"; qty: number } | { kind: "field"; field: (typeof FIELD_HEADERS)[number] } | { kind: "id" } | { kind: "ref" }>();
  for (let c = 1; c <= header.cellCount; c += 1) {
    const title = text(header.getCell(c).value);
    if (!title) continue;
    const price = /^price\s*@\s*([\d,.]+)\s*pcs/i.exec(title);
    if (price) { columns.set(c, { kind: "price", qty: Number(price[1]!.replace(/[,.]/g, "")) }); continue; }
    if (/^line\s*id$/i.test(title)) { columns.set(c, { kind: "id" }); continue; }
    if (/^ref\s*code$/i.test(title)) { columns.set(c, { kind: "ref" }); continue; }
    const field = FIELD_HEADERS.find((entry) => entry.match.test(title));
    if (field && ![...columns.values()].some((col) => col.kind === "field" && col.field.field === field.field)) {
      columns.set(c, { kind: "field", field });
    }
  }
  const tiers = [...columns.values()].flatMap((col) => (col.kind === "price" ? [col.qty] : []));
  if (!tiers.length) throw new ReplyFileError('Could not find any "Price @ … pcs" columns in the file.');

  const rows: ParsedRow[] = [];
  for (let r = headerRow + 1; r <= sheet.rowCount; r += 1) {
    const row = sheet.getRow(r);
    const parsed: ParsedRow = { row: r, prices: [], unreadable: [] };
    let anything = false;
    for (const [c, column] of columns) {
      const value = row.getCell(c).value;
      if (column.kind === "id") { parsed.lineId = text(value) || undefined; continue; }
      if (column.kind === "ref") { parsed.refCode = text(value) || undefined; continue; }
      if (column.kind === "price") {
        const n = readNumber(value);
        if (n === undefined) continue;
        anything = true;
        if (Number.isNaN(n) || n <= 0) parsed.unreadable.push(`Price @ ${column.qty} pcs`);
        else parsed.prices.push({ qty: column.qty, price: Math.round(n * 10_000) / 10_000 });
        continue;
      }
      const { field, kind } = column.field;
      if (kind === "text") {
        const t = text(value).slice(0, 1000);
        if (t) { parsed.remarks = t; anything = true; }
      } else if (kind === "date") {
        const d = readDate(value);
        if (d === undefined) continue;
        anything = true;
        if (d === null) parsed.unreadable.push("Quote valid until");
        else parsed.validUntil = d;
      } else {
        const n = readNumber(value);
        if (n === undefined) continue;
        anything = true;
        if (Number.isNaN(n) || n < 0 || (kind === "whole" && !Number.isInteger(n))) parsed.unreadable.push(text(header.getCell(c).value));
        else (parsed as unknown as Record<string, number>)[field] = n;
      }
    }
    if (parsed.lineId || parsed.refCode || anything) rows.push(parsed);
  }
  return { meta, tiers, rows };
}

export class ReplyFileError extends Error {}

/** A request line, as much as the checks need. */
export interface CheckLine {
  id: string;
  refCode: string;
  name: string;
}

export interface CheckedReply {
  lines: Array<ReplyLineValues & { lineId: string }>;
  warnings: string[];
  /** Lines of the request with no reply data at all. */
  missing: number;
  /** Rows in the file that match no line of the request. */
  unknown: number;
}

/**
 * Matches parsed rows to the request's lines and lists what the buyer should look at.
 * Rows match by hidden line ID first, then by ref code.
 */
export function checkReply(lines: CheckLine[], tiers: number[], rows: ParsedRow[], today = new Date()): CheckedReply {
  const byId = new Map(lines.map((line, index) => [line.id, index]));
  const byRef = new Map<string, number>();
  lines.forEach((line, index) => { if (!byRef.has(line.refCode.toLowerCase())) byRef.set(line.refCode.toLowerCase(), index); });
  const out = new Map<number, ReplyLineValues & { lineId: string }>();
  const warnings: string[] = [];
  let unknown = 0;
  for (const row of rows) {
    const index = (row.lineId ? byId.get(row.lineId) : undefined) ?? (row.refCode ? byRef.get(row.refCode.toLowerCase()) : undefined);
    if (index === undefined) {
      if (row.prices.length || row.moq !== undefined) unknown += 1;
      continue;
    }
    const label = `Line ${index + 1} (${lines[index]!.refCode})`;
    if (out.has(index)) { warnings.push(`${label}: appears twice in the file; the first row is used.`); continue; }
    const { row: _row, lineId: _id, refCode: _ref, unreadable, ...values } = row;
    for (const header of unreadable) warnings.push(`${label}: could not read "${header}"; left empty.`);
    out.set(index, { ...values, lineId: lines[index]!.id });
  }
  let missing = 0;
  lines.forEach((line, index) => {
    const label = `Line ${index + 1} (${line.refCode})`;
    const values = out.get(index);
    if (!values || (!values.prices.length && values.moq === undefined && !values.remarks)) {
      missing += 1;
      return;
    }
    const absent = tiers.filter((qty) => !values.prices.some((p) => p.qty === qty));
    if (values.prices.length && absent.length) warnings.push(`${label}: no price for ${absent.map((q) => q.toLocaleString("en-US")).join(" / ")} pcs.`);
    if (!values.prices.length) warnings.push(`${label}: no prices, only other details.`);
    const carton = [values.cartonLengthCm, values.cartonWidthCm, values.cartonHeightCm, values.pcsPerCarton];
    if (carton.some((v) => v !== undefined) && carton.some((v) => v === undefined)) {
      warnings.push(`${label}: carton details incomplete (length, width, height and pcs per carton are all needed).`);
    }
    if (values.validUntil && values.validUntil.getTime() < today.getTime() - 86_400_000) {
      warnings.push(`${label}: quote validity date has already passed.`);
    }
    const sorted = [...values.prices].sort((a, b) => a.qty - b.qty);
    if (sorted.some((p, i) => i > 0 && p.price > sorted[i - 1]!.price)) {
      warnings.push(`${label}: price goes up for a larger quantity; please check.`);
    }
  });
  if (missing) warnings.unshift(`${missing} of ${lines.length} lines have no reply.`);
  if (unknown) warnings.unshift(`${unknown} row(s) in the file match no line of this request and were ignored.`);
  return { lines: [...out.entries()].sort(([a], [b]) => a - b).map(([, v]) => v), warnings, missing, unknown };
}
