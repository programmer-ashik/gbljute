import PDFDocument from "pdfkit";
import PQueue from "p-queue";
import type { SupportedLocale } from "../constants/locales.js";
import type {
  CatalogBook,
  CatalogBookSection,
  CatalogBranding,
  CatalogItem,
} from "../types/catalog.types.js";
import { env } from "../config/env.js";

type PdfDoc = InstanceType<typeof PDFDocument>;

/** Site design tokens (see gbljute_front globals.css) so print matches the website. */
const C = {
  canvas: "#fbf9f5",
  ink: "#1a1a1a",
  muted: "#5c574e",
  sage: "#8b9a7d",
  sageDark: "#6d7c61",
  jute: "#c4a574",
  sand: "#e8dfd0",
  line: "#ddd4c5",
  white: "#ffffff",
} as const;

const PAGE = { w: 595.28, h: 841.89, margin: 36 } as const;
const PER_PAGE = 4;
const CONTENTS_ROWS_PER_PAGE = 16;

const imageQueue = new PQueue({ concurrency: 6 });

interface Labels {
  catalogue: string;
  collection: string;
  contents: string;
  page: string;
  itemCode: string;
  size: string;
  material: string;
  moq: string;
  pcs: string;
  sets: string;
  set: string;
  carton: string;
  fob: string;
  leadTime: string;
  days: string;
  hs: string;
  origin: string;
  weight: string;
  gsm: string;
  care: string;
  packaging: string;
  colours: string;
  tiers: string;
  quantity: string;
  unitPrice: string;
  discount: string;
  specSheet: string;
  generated: string;
  isNew: string;
  sale: string;
  customisable: string;
  container20: string;
  container40: string;
  description: string;
  keyFacts: string;
  cartonSize: string;
  cbmUnit: string;
  unitsCarton: string;
  disclaimer: string;
  products: string;
}

const EN: Labels = {
  catalogue: "Product Catalogue",
  collection: "Complete collection",
  contents: "Contents",
  page: "Page",
  itemCode: "Item code",
  size: "Size",
  material: "Material",
  moq: "MOQ",
  pcs: "pcs",
  sets: "sets",
  set: "Set",
  carton: "Carton",
  fob: "FOB price",
  leadTime: "Lead time",
  days: "days",
  hs: "HS code",
  origin: "Origin",
  weight: "Weight",
  gsm: "GSM",
  care: "Care instructions",
  packaging: "Packaging & logistics",
  colours: "Colours",
  tiers: "Price tiers",
  quantity: "Quantity",
  unitPrice: "Unit price",
  discount: "Discount",
  specSheet: "Specification sheet",
  generated: "Generated",
  isNew: "NEW",
  sale: "SALE",
  customisable: "CUSTOM",
  container20: "20ft container",
  container40: "40ft HQ container",
  description: "Description",
  keyFacts: "Key facts",
  cartonSize: "Carton size",
  cbmUnit: "CBM per unit",
  unitsCarton: "Units per carton",
  disclaimer:
    "Indicative FOB prices in EUR. Final prices are confirmed in the quotation.",
  products: "products",
};

const ES: Labels = {
  catalogue: "Catálogo de productos",
  collection: "Colección completa",
  contents: "Índice",
  page: "Página",
  itemCode: "Referencia",
  size: "Medidas",
  material: "Material",
  moq: "Pedido mín.",
  pcs: "uds",
  sets: "juegos",
  set: "Juego",
  carton: "Caja",
  fob: "Precio FOB",
  leadTime: "Plazo",
  days: "días",
  hs: "Código HS",
  origin: "Origen",
  weight: "Peso",
  gsm: "Gramaje (GSM)",
  care: "Cuidado",
  packaging: "Embalaje y logística",
  colours: "Colores",
  tiers: "Escalas de precio",
  quantity: "Cantidad",
  unitPrice: "Precio unitario",
  discount: "Descuento",
  specSheet: "Ficha técnica",
  generated: "Generado el",
  isNew: "NUEVO",
  sale: "OFERTA",
  customisable: "PERSONALIZABLE",
  container20: "Contenedor 20'",
  container40: "Contenedor 40' HQ",
  description: "Descripción",
  keyFacts: "Datos clave",
  cartonSize: "Medidas de caja",
  cbmUnit: "CBM por unidad",
  unitsCarton: "Uds. por caja",
  disclaimer:
    "Precios FOB indicativos en EUR. El precio final se confirma en la cotización.",
  products: "productos",
};

/** Built-in PDF fonts only cover Latin text, so nl/de use English labels and ar falls back to en upstream. */
const labelsFor = (language: SupportedLocale): Labels => (language === "es" ? ES : EN);

const money = (value: number): string => `€${value.toFixed(2)}`;
const clean = (value: string): string => value.replace(/\s+/g, " ").trim();
const clip = (value: string, max: number): string =>
  value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;

/* ------------------------------------------------------------------ */
/* Images                                                              */
/* ------------------------------------------------------------------ */

const resolveUrl = (url: string): string => {
  if (/^https?:\/\//i.test(url)) return url;
  const base = env.APP_PUBLIC_URL.replace(/\/$/, "");
  return url.startsWith("/") ? `${base}${url}` : `${base}/${url}`;
};

/** pdfkit cannot draw WebP, so ask Cloudinary for a JPEG rendition. */
const pdfFriendlyUrl = (url: string, width: number): string =>
  /res\.cloudinary\.com/.test(url) && url.includes("/upload/")
    ? url.replace("/upload/", `/upload/f_jpg,q_75,w_${width}/`)
    : url;

const download = async (url: string): Promise<Buffer | null> => {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "image/jpeg,image/png;q=0.9" },
    });
    if (!response.ok) return null;
    const type = response.headers.get("content-type") ?? "";
    if (!/image\/(jpe?g|png)/i.test(type)) return null;
    return Buffer.from(await response.arrayBuffer());
  } catch {
    return null;
  }
};

const fetchImage = async (url: string | undefined, width = 700): Promise<Buffer | null> => {
  if (!url) return null;
  const href = pdfFriendlyUrl(resolveUrl(url), width);
  const result = (await imageQueue.add(() => download(href))) as Buffer | null | undefined;
  return result ?? null;
};

/* ------------------------------------------------------------------ */
/* Drawing helpers                                                     */
/* ------------------------------------------------------------------ */

interface TextOptions {
  w: number;
  h?: number;
  size?: number;
  bold?: boolean;
  color?: string;
  align?: "left" | "center" | "right";
  lineGap?: number;
}

const write = (doc: PdfDoc, text: string, x: number, y: number, options: TextOptions) => {
  doc
    .font(options.bold ? "Helvetica-Bold" : "Helvetica")
    .fontSize(options.size ?? 8)
    .fillColor(options.color ?? C.ink)
    .text(text, x, y, {
      width: options.w,
      height: options.h,
      align: options.align ?? "left",
      ellipsis: true,
      lineGap: options.lineGap,
    });
};

const drawCover = (doc: PdfDoc, buffer: Buffer | null, x: number, y: number, w: number, h: number) => {
  doc.rect(x, y, w, h).fill(C.sand);
  if (!buffer) return;
  doc.save();
  doc.rect(x, y, w, h).clip();
  try {
    doc.image(buffer, x, y, { cover: [w, h], align: "center", valign: "center" });
  } catch {
    /* unreadable image: keep the sand placeholder */
  }
  doc.restore();
};

const drawTag = (doc: PdfDoc, text: string, x: number, y: number, bg: string, fg: string): number => {
  doc.font("Helvetica-Bold").fontSize(6);
  const width = doc.widthOfString(text) + 12;
  doc.rect(x, y, width, 13).fill(bg);
  doc.fillColor(fg).text(text, x + 6, y + 3.6, { width: width - 6, lineBreak: false });
  return width + 4;
};

const drawHeading = (doc: PdfDoc, text: string, x: number, y: number, w: number) => {
  write(doc, text.toUpperCase(), x, y, { w, size: 8, bold: true, color: C.sageDark });
  doc.moveTo(x, y + 13).lineTo(x + w, y + 13).lineWidth(0.8).stroke(C.jute);
};

const drawRows = (
  doc: PdfDoc,
  rows: Array<[string, string]>,
  x: number,
  y: number,
  w: number,
  labelW: number,
  rowH = 18,
): number => {
  let cursor = y;
  rows.forEach(([label, value], index) => {
    if (index % 2 === 0) doc.rect(x, cursor, w, rowH).fill(C.sand);
    write(doc, label, x + 6, cursor + 5.5, { w: labelW - 8, h: 10, size: 7, bold: true, color: C.muted });
    write(doc, value, x + labelW, cursor + 5, { w: w - labelW - 6, h: 10, size: 8 });
    cursor += rowH;
  });
  return cursor;
};

const collectContact = (branding: CatalogBranding): string =>
  [branding.website, branding.email, branding.phone].filter(Boolean).join("   ·   ");

const newDoc = (title: string, branding: CatalogBranding) => {
  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    bufferPages: true,
    info: { Title: title, Author: branding.companyName, Creator: branding.companyName },
  });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk as Buffer));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  return { doc, done };
};

const paintFooters = (doc: PdfDoc, branding: CatalogBranding, labels: Labels, skipFirst: boolean) => {
  const range = doc.bufferedPageRange();
  for (let index = skipFirst ? 1 : 0; index < range.count; index += 1) {
    doc.switchToPage(range.start + index);
    doc.moveTo(PAGE.margin, PAGE.h - 34).lineTo(PAGE.w - PAGE.margin, PAGE.h - 34).lineWidth(0.5).stroke(C.line);
    doc.font("Helvetica").fontSize(7).fillColor(C.muted);
    doc.text(
      clip([branding.companyName, branding.website].filter(Boolean).join("  ·  "), 90),
      PAGE.margin,
      PAGE.h - 26,
      { width: 320, lineBreak: false },
    );
    doc.text(`${labels.page} ${index + 1}`, PAGE.w - PAGE.margin - 120, PAGE.h - 26, {
      width: 120,
      align: "right",
      lineBreak: false,
    });
  }
};

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

const drawCoverPage = async (doc: PdfDoc, book: CatalogBook, labels: Labels) => {
  doc.rect(0, 0, PAGE.w, PAGE.h).fill(C.canvas);
  doc.rect(0, 0, PAGE.w, 10).fill(C.jute);

  const left = PAGE.margin + 14;
  let y = 90;
  const logo = await fetchImage(book.branding.logoUrl, 400);
  if (logo) {
    try {
      doc.image(logo, left, y, { fit: [160, 64] });
      y += 84;
    } catch {
      /* skip unreadable logo */
    }
  }
  write(doc, book.branding.companyName.toUpperCase(), left, y, {
    w: 420,
    size: 11,
    bold: true,
    color: C.sageDark,
  });

  doc.rect(left, 290, 64, 4).fill(C.jute);
  write(doc, labels.catalogue, left, 312, { w: PAGE.w - left * 2, h: 100, size: 40, bold: true, lineGap: 2 });
  write(doc, book.category?.name ?? labels.collection, left, 430, {
    w: PAGE.w - left * 2,
    h: 50,
    size: 18,
    color: C.muted,
  });
  write(
    doc,
    `${book.totalItems} ${labels.products}  ·  ${labels.generated} ${book.generatedAt.slice(0, 10)}`,
    left,
    480,
    { w: PAGE.w - left * 2, size: 9, color: C.muted },
  );

  const bandTop = PAGE.h - 120;
  doc.rect(0, bandTop, PAGE.w, 120).fill(C.sageDark);
  const lines = [collectContact(book.branding), book.branding.address].filter(Boolean);
  write(doc, lines.join("\n"), left, bandTop + 40, {
    w: PAGE.w - left * 2,
    h: 50,
    size: 9,
    color: C.white,
    lineGap: 4,
  });
};

const drawContentsPages = (
  doc: PdfDoc,
  sections: CatalogBookSection[],
  startPages: number[],
  labels: Labels,
) => {
  for (let offset = 0; offset < sections.length; offset += CONTENTS_ROWS_PER_PAGE) {
    doc.addPage();
    doc.rect(0, 0, PAGE.w, 10).fill(C.jute);
    write(doc, labels.contents, PAGE.margin + 4, 64, { w: 400, size: 26, bold: true });
    doc.rect(PAGE.margin + 4, 106, 48, 3).fill(C.jute);

    let y = 140;
    sections.slice(offset, offset + CONTENTS_ROWS_PER_PAGE).forEach((section, index) => {
      const pageNumber = startPages[offset + index];
      write(doc, section.category.name, PAGE.margin + 4, y, { w: 380, h: 18, size: 12, bold: true });
      write(doc, `${section.items.length} ${labels.products}`, PAGE.margin + 4, y + 16, {
        w: 300,
        size: 8,
        color: C.muted,
      });
      write(doc, String(pageNumber), PAGE.w - PAGE.margin - 64, y + 2, {
        w: 60,
        size: 12,
        bold: true,
        color: C.sageDark,
        align: "right",
      });
      doc.moveTo(PAGE.margin + 4, y + 34).lineTo(PAGE.w - PAGE.margin, y + 34).lineWidth(0.5).stroke(C.line);
      y += 44;
    });
  }
};

const drawProductPage = (
  doc: PdfDoc,
  sectionName: string,
  companyName: string,
  items: CatalogItem[],
  images: Array<Buffer | null>,
  labels: Labels,
) => {
  doc.rect(0, 0, PAGE.w, 40).fill(C.sageDark);
  write(doc, sectionName, PAGE.margin, 14, { w: 360, h: 14, size: 11, bold: true, color: C.white });
  write(doc, companyName, PAGE.w - PAGE.margin - 160, 16, {
    w: 160,
    h: 12,
    size: 8,
    color: C.white,
    align: "right",
  });

  const gap = 18;
  const top = 58;
  const bottom = PAGE.h - 48;
  const cardW = (PAGE.w - PAGE.margin * 2 - gap) / 2;
  const cardH = (bottom - top - gap) / 2;
  const imageH = 180;

  items.forEach((item, index) => {
    const x = PAGE.margin + (index % 2) * (cardW + gap);
    const y = top + Math.floor(index / 2) * (cardH + gap);

    doc.rect(x, y, cardW, cardH).lineWidth(0.6).stroke(C.line);
    drawCover(doc, images[index] ?? null, x, y, cardW, imageH);

    let tagX = x + 8;
    if (item.isNewArrival) tagX += drawTag(doc, labels.isNew, tagX, y + 8, C.canvas, C.ink);
    if (item.price.onSale) tagX += drawTag(doc, labels.sale, tagX, y + 8, C.jute, C.ink);
    if (item.isCustomizable) drawTag(doc, labels.customisable, tagX, y + 8, C.canvas, C.ink);

    const px = x + 10;
    const pw = cardW - 20;
    let ty = y + imageH + 10;
    write(doc, clean(item.name), px, ty, { w: pw, h: 26, size: 10, bold: true });
    ty += 28;
    write(
      doc,
      [item.itemCode, item.hsCode ? `${labels.hs} ${item.hsCode}` : ""].filter(Boolean).join("  ·  ") || " ",
      px,
      ty,
      { w: pw, h: 10, size: 7, color: C.muted },
    );
    ty += 14;

    const moqLine = [
      `${item.moq} ${item.unitType === "set" ? labels.sets : labels.pcs}`,
      item.leadTimeDays ? `${item.leadTimeDays} ${labels.days}` : "",
    ]
      .filter(Boolean)
      .join("  ·  ");
    const cartonLine = [
      `${item.packaging.unitsPerBox} ${labels.pcs}`,
      item.packaging.cbmPerCarton > 0 ? `${item.packaging.cbmPerCarton} CBM` : "",
    ]
      .filter(Boolean)
      .join("  ·  ");
    const rows: Array<[string, string]> = [
      [labels.size, item.dimensions.slice(0, 3).join("  |  ") || "—"],
      ...(item.setSummary ? [[labels.set, clip(item.setSummary, 90)] as [string, string]] : []),
      [labels.material, clip(clean(item.materials), 60) || "—"],
      [labels.moq, moqLine],
      [labels.carton, cartonLine],
    ];
    rows.forEach(([label, value]) => {
      write(doc, label, px, ty, { w: 56, h: 10, size: 7, bold: true, color: C.muted });
      write(doc, value, px + 58, ty, { w: pw - 58, h: 10, size: 7.5 });
      ty += 11;
    });

    const blockY = y + cardH - 52;
    doc.rect(px, blockY, pw, 42).fill(C.sand);
    write(doc, labels.fob, px + 8, blockY + 6, { w: 90, size: 6.5, bold: true, color: C.muted });
    write(doc, money(item.price.unitPrice), px + 8, blockY + 16, {
      w: 100,
      size: 14,
      bold: true,
      color: C.sageDark,
    });
    const tierLine = item.price.tiers
      .slice(1, 4)
      .map((tier) => `${tier.minQty}+ ${money(tier.unitPrice)}`)
      .join("   ");
    write(doc, tierLine, px + 100, blockY + 19, {
      w: pw - 108,
      h: 20,
      size: 7,
      color: C.muted,
      align: "right",
    });
  });
};

export async function buildCatalogPdf(
  book: CatalogBook,
  language: SupportedLocale,
): Promise<Buffer> {
  const labels = labelsFor(language);
  const title = `${book.branding.companyName} – ${labels.catalogue}${book.category ? ` – ${book.category.name}` : ""}`;
  const { doc, done } = newDoc(title, book.branding);

  try {
    const hasContents = book.sections.length > 1;
    const contentsPages = hasContents
      ? Math.ceil(book.sections.length / CONTENTS_ROWS_PER_PAGE)
      : 0;
    let nextPage = 2 + contentsPages;
    const startPages = book.sections.map((section) => {
      const start = nextPage;
      nextPage += Math.ceil(section.items.length / PER_PAGE);
      return start;
    });

    await drawCoverPage(doc, book, labels);
    if (hasContents) drawContentsPages(doc, book.sections, startPages, labels);

    for (const section of book.sections) {
      for (let offset = 0; offset < section.items.length; offset += PER_PAGE) {
        const chunk = section.items.slice(offset, offset + PER_PAGE);
        const images = await Promise.all(chunk.map((item) => fetchImage(item.image)));
        doc.addPage();
        drawProductPage(doc, section.category.name, book.branding.companyName, chunk, images, labels);
      }
    }

    paintFooters(doc, book.branding, labels, true);
  } finally {
    doc.end();
  }
  return done;
}

/* ------------------------------------------------------------------ */
/* Single product specification sheet                                  */
/* ------------------------------------------------------------------ */

export async function buildSpecSheetPdf(
  item: CatalogItem,
  branding: CatalogBranding,
  language: SupportedLocale,
): Promise<Buffer> {
  const labels = labelsFor(language);
  const { doc, done } = newDoc(`${item.name} – ${labels.specSheet}`, branding);

  try {
    const [logo, ...photos] = await Promise.all([
      fetchImage(branding.logoUrl, 400),
      ...item.images.slice(0, 4).map((url) => fetchImage(url, 900)),
    ]);

    const m = PAGE.margin;
    const fullW = PAGE.w - m * 2;

    // Header
    doc.rect(0, 0, PAGE.w, 8).fill(C.jute);
    let textX = m;
    if (logo) {
      try {
        doc.image(logo, m, 26, { fit: [110, 44] });
        textX = m + 124;
      } catch {
        /* skip unreadable logo */
      }
    }
    write(doc, branding.companyName.toUpperCase(), textX, 36, {
      w: 260,
      size: 10,
      bold: true,
      color: C.sageDark,
    });
    write(doc, labels.specSheet.toUpperCase(), PAGE.w - m - 200, 38, {
      w: 200,
      size: 8,
      bold: true,
      color: C.muted,
      align: "right",
    });
    doc.moveTo(m, 84).lineTo(PAGE.w - m, 84).lineWidth(0.8).stroke(C.jute);

    // Title
    const crumb = [item.category?.name, item.subcategory?.name].filter(Boolean).join("  ›  ");
    write(doc, crumb || " ", m, 98, { w: fullW, h: 10, size: 8, color: C.sageDark });
    doc.font("Helvetica-Bold").fontSize(21);
    const nameH = Math.min(52, doc.heightOfString(clean(item.name), { width: fullW }));
    write(doc, clean(item.name), m, 112, { w: fullW, h: 52, size: 21, bold: true });
    write(doc, item.itemCode, m, 112 + nameH + 4, { w: fullW, h: 12, size: 10, color: C.muted });

    // Gallery (left) + key facts (right)
    const bodyY = 112 + nameH + 30;
    const imageSize = 240;
    drawCover(doc, photos[0] ?? null, m, bodyY, imageSize, imageSize);
    const thumbs = photos.slice(1, 4);
    const thumbSize = (imageSize - 12) / 3;
    thumbs.forEach((buffer, index) => {
      drawCover(doc, buffer, m + index * (thumbSize + 6), bodyY + imageSize + 8, thumbSize, thumbSize);
    });

    const colX = m + imageSize + 22;
    const colW = PAGE.w - m - colX;
    drawHeading(doc, labels.keyFacts, colX, bodyY, colW);
    const facts: Array<[string, string]> = [];
    if (item.dimensions.length) facts.push([labels.size, item.dimensions.slice(0, 3).join("  |  ")]);
    if (item.setSummary) facts.push([labels.set, clip(item.setSummary, 140)]);
    if (item.materials) facts.push([labels.material, clip(clean(item.materials), 70)]);
    if (item.colors.length) {
      facts.push([labels.colours, clip(item.colors.map((color) => color.name).join(", "), 70)]);
    }
    if (item.weight) facts.push([labels.weight, `${item.weight} kg`]);
    if (item.gsm) facts.push([labels.gsm, String(item.gsm)]);
    facts.push([labels.moq, `${item.moq} ${item.unitType === "set" ? labels.sets : labels.pcs}`]);
    if (item.leadTimeDays) facts.push([labels.leadTime, `${item.leadTimeDays} ${labels.days}`]);
    if (item.hsCode) facts.push([labels.hs, item.hsCode]);
    facts.push([labels.origin, item.countryOfOrigin]);
    const factsEnd = drawRows(doc, facts, colX, bodyY + 20, colW, 78);

    // Price tiers (left) + packaging (right)
    const lowerY = Math.max(bodyY + imageSize + 8 + thumbSize + 24, factsEnd + 22);
    const tierW = 240;
    drawHeading(doc, labels.tiers, m, lowerY, tierW);
    let ty = lowerY + 20;
    doc.rect(m, ty, tierW, 18).fill(C.sageDark);
    [labels.quantity, labels.unitPrice, labels.discount].forEach((text, index) => {
      write(doc, text, m + 6 + index * 82, ty + 5.5, { w: 78, h: 10, size: 7, bold: true, color: C.white });
    });
    ty += 18;
    item.price.tiers.forEach((tier, index) => {
      if (index % 2 === 0) doc.rect(m, ty, tierW, 18).fill(C.sand);
      const range = tier.maxQty ? `${tier.minQty} – ${tier.maxQty}` : `${tier.minQty}+`;
      write(doc, range, m + 6, ty + 5, { w: 76, h: 10, size: 8 });
      write(doc, money(tier.unitPrice), m + 88, ty + 5, { w: 76, h: 10, size: 8, bold: true, color: C.sageDark });
      write(doc, tier.discountPct ? `-${tier.discountPct}%` : "—", m + 170, ty + 5, {
        w: 66,
        h: 10,
        size: 8,
        color: C.muted,
      });
      ty += 18;
    });

    drawHeading(doc, labels.packaging, colX, lowerY, colW);
    const pack: Array<[string, string]> = [[labels.unitsCarton, String(item.packaging.unitsPerBox)]];
    if (item.packaging.cartonCm) {
      const { length, width, height } = item.packaging.cartonCm;
      pack.push([labels.cartonSize, `${length} x ${width} x ${height} cm`]);
    }
    if (item.packaging.cbmPerCarton > 0) pack.push(["CBM / " + labels.carton.toLowerCase(), String(item.packaging.cbmPerCarton)]);
    if (item.packaging.cbmPerUnit > 0) pack.push([labels.cbmUnit, String(item.packaging.cbmPerUnit)]);
    if (item.packaging.containerCapacity.twentyFoot) {
      pack.push([labels.container20, `${item.packaging.containerCapacity.twentyFoot} ${labels.pcs}`]);
    }
    if (item.packaging.containerCapacity.fortyFoot) {
      pack.push([labels.container40, `${item.packaging.containerCapacity.fortyFoot} ${labels.pcs}`]);
    }
    const packEnd = drawRows(doc, pack, colX, lowerY + 20, colW, 96);

    // Description + care
    const textY = Math.max(ty, packEnd) + 22;
    const half = (fullW - 20) / 2;
    const description = clip(clean(item.description), 520);
    const care = clip(clean([item.careInstructions, item.packaging.notes].filter(Boolean).join(". ")), 360);
    if (description) {
      drawHeading(doc, labels.description, m, textY, care ? half : fullW);
      write(doc, description, m, textY + 20, {
        w: care ? half : fullW,
        h: Math.max(20, PAGE.h - 70 - (textY + 20)),
        size: 8,
        color: C.muted,
        lineGap: 2,
      });
    }
    if (care) {
      const careX = description ? m + half + 20 : m;
      drawHeading(doc, labels.care, careX, textY, description ? half : fullW);
      write(doc, care, careX, textY + 20, {
        w: description ? half : fullW,
        h: Math.max(20, PAGE.h - 70 - (textY + 20)),
        size: 8,
        color: C.muted,
        lineGap: 2,
      });
    }

    // Footer
    doc.moveTo(m, PAGE.h - 56).lineTo(PAGE.w - m, PAGE.h - 56).lineWidth(0.5).stroke(C.line);
    write(doc, labels.disclaimer, m, PAGE.h - 48, { w: fullW, h: 10, size: 7, color: C.muted });
    write(doc, collectContact(branding) || branding.companyName, m, PAGE.h - 34, {
      w: fullW,
      h: 10,
      size: 7.5,
      bold: true,
      color: C.sageDark,
    });
  } finally {
    doc.end();
  }
  return done;
}
