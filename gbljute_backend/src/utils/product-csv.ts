import { ApiError } from "./api-error.js";

export function parseProductCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false, closed = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') { cell += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === ",") {
      row.push(cell.trim()); cell = ""; closed = false;
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; cell = ""; closed = false;
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (closed || c === '"') throw new ApiError(400, "Malformed CSV quoting");
    else cell += c;
  }
  if (quoted) throw new ApiError(400, "Unclosed CSV quote");
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row);
  const headers = rows.shift() ?? [];
  const required = ["name", "category", "sku", "basePrice", "image"];
  const allowed = [...required, "subcategory", "stock", "variants", "description"];
  if (required.some(k => !headers.includes(k)) || headers.some(k => !allowed.includes(k)) ||
    new Set(headers).size !== headers.length) throw new ApiError(400, "Invalid product CSV headers");
  if (!rows.length || rows.length > 100) throw new ApiError(400, "Supply between 1 and 100 product rows");
  return rows.map((cells, index) => ({
    row: index + 2, valid: cells.length === headers.length,
    values: Object.fromEntries(headers.map((key, i) => [key, cells[i] ?? ""])),
  }));
}
