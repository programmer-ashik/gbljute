import ExcelJS from "exceljs";

/**
 * The factory price-request workbook. Neutral on purpose: no brand, website or logo,
 * so a factory cannot trace our buyers. Grey cells are our specification (locked),
 * yellow cells are for the factory. A hidden sheet holds the ids Step 2 needs to
 * read a filled file back.
 */

export interface ExcelLine {
  id: string;
  refCode: string;
  name: string;
  photo?: string;
  material?: string;
  sizeText?: string;
  colour?: string;
  setText?: string;
  printFinish?: string;
  packing?: string;
  note?: string;
}

export interface ExcelRequest {
  id: string;
  number: string;
  title: string;
  portName: string;
  tiers: number[];
  deadline?: Date | null;
  replyTo?: string;
  packing?: string;
  notes?: string;
  createdAt: Date;
  lines: ExcelLine[];
}

export interface ExcelSupplier {
  id: string;
  name: string;
}

export type ImageLoader = (url: string) => Promise<{ buffer: Buffer; extension: "jpeg" | "png" } | null>;

/** Removes our brand from text that goes to a factory. */
export const stripBrand = (text?: string | null): string =>
  (text ?? "")
    .replace(/\b(?:www\.)?gbltrade(?:\.es)?\b/gi, "")
    .replace(/\bGBL[\s-]*jute\b/gi, "")
    .replace(/\bGBL\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,–-]+|[\s,–-]+$/g, "")
    .trim();

const GREY = "FFF1F1EF";
const YELLOW = "FFFFF4C2";
const HEAD = "FF2F2F2F";
const BORDER = { style: "thin" as const, color: { argb: "FFCCCCCC" } };
const BOX = { top: BORDER, left: BORDER, bottom: BORDER, right: BORDER };

const dateText = (date?: Date | null) =>
  date ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date) : "";
const qty = (n: number) => new Intl.NumberFormat("en-US").format(n);

type FactoryColumn = { header: string; width: number; kind: "decimal" | "whole" | "date" | "text"; format?: string };

/** Columns the factory fills, in order. Exported so Step 2 can read them back. */
export function factoryColumns(tiers: number[]): FactoryColumn[] {
  return [
    ...tiers.map((tier) => ({ header: `Price @ ${qty(tier)} pcs (USD)`, width: 13, kind: "decimal" as const, format: "0.00" })),
    { header: "MOQ (pcs)", width: 10, kind: "whole" },
    { header: "Production lead time (days)", width: 13, kind: "whole" },
    { header: "Sample price (USD)", width: 11, kind: "decimal", format: "0.00" },
    { header: "Sample time (days)", width: 10, kind: "whole" },
    { header: "Pcs per carton", width: 10, kind: "whole" },
    { header: "Carton length (cm)", width: 10, kind: "decimal", format: "0.0" },
    { header: "Carton width (cm)", width: 10, kind: "decimal", format: "0.0" },
    { header: "Carton height (cm)", width: 10, kind: "decimal", format: "0.0" },
    { header: "Carton gross weight (kg)", width: 11, kind: "decimal", format: "0.00" },
    { header: "Monthly capacity (pcs)", width: 12, kind: "whole" },
    { header: "Quote valid until", width: 13, kind: "date", format: "dd mmm yyyy" },
    { header: "Remarks", width: 30, kind: "text" },
  ];
}

const SPEC_COLUMNS = [
  { header: "Line", width: 6 },
  { header: "Ref code", width: 16 },
  { header: "Photo", width: 13 },
  { header: "Product", width: 30 },
  { header: "Material", width: 20 },
  { header: "Size", width: 22 },
  { header: "Colour", width: 13 },
  { header: "Set contents", width: 24 },
  { header: "Print / finish", width: 20 },
  { header: "Packing", width: 22 },
  { header: "Notes", width: 26 },
] as const;

const PHOTO_COL = 3; // 1-based
const FIRST_ROW = 6;

export async function buildPriceRequestWorkbook(
  request: ExcelRequest,
  supplier: ExcelSupplier,
  loadImage?: ImageLoader,
): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "";
  workbook.lastModifiedBy = "";
  workbook.company = "";
  workbook.created = request.createdAt;
  workbook.title = `Price request ${request.number}`;

  const title = stripBrand(request.title);
  const port = request.portName.trim() || "port to be agreed";
  const tiers = request.tiers.length ? request.tiers : [500, 1000, 5000];
  const deadline = dateText(request.deadline);

  // Sheet 1: instructions.
  const info = workbook.addWorksheet("Instructions", { views: [{ showGridLines: false }] });
  info.getColumn(1).width = 26;
  info.getColumn(2).width = 80;
  info.getCell("A1").value = "Price request";
  info.getCell("A1").font = { size: 18, bold: true };
  const facts: Array<[string, string]> = [
    ["Request no.", request.number],
    ["Subject", title],
    ["For", supplier.name],
    ["Date", dateText(request.createdAt)],
    ["Please reply by", deadline || "As soon as possible"],
    ["Prices", `USD, FOB ${port}`],
    ["Quantity tiers", tiers.map(qty).join(" / ") + " pcs"],
    ["Lines", String(request.lines.length)],
    ["Default packing", stripBrand(request.packing) || "See each line"],
    ["Reply to", request.replyTo?.trim() || ""],
    ["Notes", request.notes?.trim() || ""],
  ];
  facts.forEach(([label, value], index) => {
    const row = info.getRow(index + 3);
    row.getCell(1).value = label;
    row.getCell(1).font = { bold: true, color: { argb: "FF555555" } };
    row.getCell(2).value = value;
    row.getCell(2).alignment = { wrapText: true, vertical: "top" };
  });
  const howStart = facts.length + 5;
  info.getCell(`A${howStart}`).value = "How to fill in this file";
  info.getCell(`A${howStart}`).font = { size: 13, bold: true };
  [
    'Open the sheet "Price request". Each row is one product or one size/colour.',
    "Fill in the YELLOW cells only. The grey cells are our specification; please do not change them or the order of the rows.",
    `Prices are in USD per piece (per set where the line is a set), FOB ${port}, including your standard export packing.`,
    "Give a price for each quantity tier. Leave a cell empty if you cannot offer that quantity.",
    "Carton details are for your standard export carton for this item.",
    "Use Remarks for anything else: other materials, a better price for larger quantities, or questions.",
    `Save the file and send it back${deadline ? ` by ${deadline}` : ""}${request.replyTo?.trim() ? ` to ${request.replyTo.trim()}` : ""}.`,
  ].forEach((text, index) => {
    const row = info.getRow(howStart + 1 + index);
    row.getCell(1).value = `${index + 1}.`;
    row.getCell(1).alignment = { horizontal: "right", vertical: "top" };
    row.getCell(2).value = text;
    row.getCell(2).alignment = { wrapText: true, vertical: "top" };
  });

  // Sheet 2: the lines.
  const factory = factoryColumns(tiers);
  const sheet = workbook.addWorksheet("Price request", {
    views: [{ state: "frozen", xSplit: 4, ySplit: FIRST_ROW - 1, zoomScale: 90 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  const specCount = SPEC_COLUMNS.length;
  const lastFactoryCol = specCount + factory.length;
  const idCol = lastFactoryCol + 1;
  SPEC_COLUMNS.forEach((column, index) => { sheet.getColumn(index + 1).width = column.width; });
  factory.forEach((column, index) => { sheet.getColumn(specCount + index + 1).width = column.width; });
  sheet.getColumn(idCol).hidden = true;

  sheet.getCell("A1").value = `Price request ${request.number}${title ? ` · ${title}` : ""}`;
  sheet.getCell("A1").font = { size: 14, bold: true };
  sheet.getCell("A2").value = [`For ${supplier.name}`, `USD, FOB ${port}`, deadline ? `Reply by ${deadline}` : ""].filter(Boolean).join("  ·  ");
  sheet.getCell("A2").font = { color: { argb: "FF555555" } };

  sheet.mergeCells(4, 1, 4, specCount);
  sheet.mergeCells(4, specCount + 1, 4, lastFactoryCol);
  const ours = sheet.getCell(4, 1);
  ours.value = "Our specification";
  ours.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREY } };
  const yours = sheet.getCell(4, specCount + 1);
  yours.value = "Your quotation (please fill in the yellow cells)";
  yours.fill = { type: "pattern", pattern: "solid", fgColor: { argb: YELLOW } };
  for (const cell of [ours, yours]) {
    cell.font = { bold: true };
    cell.alignment = { vertical: "middle" };
  }

  const headers = [...SPEC_COLUMNS.map((c) => c.header), ...factory.map((c) => c.header), "Line ID"];
  const headerRow = sheet.getRow(FIRST_ROW - 1);
  headers.forEach((text, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = text;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEAD } };
    cell.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
    cell.border = BOX;
  });
  headerRow.height = 42;

  const fallbackPacking = stripBrand(request.packing);
  for (const [index, line] of request.lines.entries()) {
    const row = sheet.getRow(FIRST_ROW + index);
    const spec = [
      index + 1,
      line.refCode,
      "",
      stripBrand(line.name),
      stripBrand(line.material),
      line.sizeText ?? "",
      stripBrand(line.colour),
      line.setText ?? "",
      line.printFinish ?? "",
      stripBrand(line.packing) || fallbackPacking,
      line.note ?? "",
    ];
    spec.forEach((value, col) => {
      const cell = row.getCell(col + 1);
      cell.value = value;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREY } };
      cell.alignment = { wrapText: true, vertical: "top", horizontal: col === 0 ? "center" : "left" };
      cell.border = BOX;
      cell.font = { size: 10 };
    });
    factory.forEach((column, offset) => {
      const cell = row.getCell(specCount + offset + 1);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: YELLOW } };
      cell.border = BOX;
      cell.protection = { locked: false };
      cell.alignment = { vertical: "top", wrapText: column.kind === "text" };
      cell.font = { size: 10 };
      if (column.format) cell.numFmt = column.format;
      if (column.kind === "decimal" || column.kind === "whole") {
        cell.dataValidation = {
          type: column.kind,
          operator: "greaterThanOrEqual",
          allowBlank: true,
          formulae: [0],
          showErrorMessage: true,
          errorTitle: "Numbers only",
          error: column.kind === "whole" ? "Enter a whole number of 0 or more." : "Enter a number of 0 or more, e.g. 1.25",
        };
      } else if (column.kind === "date") {
        cell.dataValidation = {
          type: "date",
          operator: "greaterThan",
          allowBlank: true,
          formulae: [new Date(Date.UTC(2020, 0, 1))],
          showErrorMessage: true,
          errorTitle: "Date",
          error: "Enter a date, e.g. 31/03/2027",
        };
      }
    });
    row.getCell(idCol).value = line.id;
    row.height = 62;
  }

  if (loadImage) {
    await mapLimit(request.lines, 4, async (line, index) => {
      if (!line.photo) return;
      const image = await loadImage(line.photo).catch(() => null);
      if (!image) return;
      const id = workbook.addImage({ buffer: image.buffer as unknown as ExcelJS.Buffer, extension: image.extension });
      const row = FIRST_ROW + index - 1; // 0-based anchor
      sheet.addImage(id, { tl: { col: PHOTO_COL - 1 + 0.08, row: row + 0.06 }, ext: { width: 76, height: 76 }, editAs: "oneCell" });
    });
  }

  await sheet.protect("", {
    selectLockedCells: true,
    selectUnlockedCells: true,
    formatColumns: true,
    formatRows: true,
  });

  // Ids for reading the filled file back (Step 2). Not visible in Excel's sheet list.
  const meta = workbook.addWorksheet("meta", { state: "veryHidden" });
  meta.getCell("A1").value = "price-request";
  meta.getCell("A2").value = request.id;
  meta.getCell("A3").value = supplier.id;
  meta.getCell("A4").value = request.number;
  meta.getCell("A5").value = 1;

  workbook.views = [{ x: 0, y: 0, width: 20000, height: 12000, firstSheet: 0, activeTab: 1, visibility: "visible" }];
  return workbook;
}

async function mapLimit<T>(items: T[], limit: number, work: (item: T, index: number) => Promise<void>) {
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      await work(items[index]!, index);
    }
  });
  await Promise.all(runners);
}

/** A file name the factory can keep: FPR-2026-001_Rahman-Jute.xlsx */
export const priceRequestFileName = (number: string, supplierName: string) => {
  const factory = supplierName.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40);
  return `${number}${factory ? `_${factory}` : ""}.xlsx`;
};
