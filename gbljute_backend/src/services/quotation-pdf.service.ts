import PDFDocument from "pdfkit";
import type { IQuotation, IQuotationItem } from "../models/quotation.model.js";
import {
  defaultQuotationPdfTemplate,
  type IQuotationPdfTemplate,
} from "../models/settings.model.js";
import { env } from "../config/env.js";

type PdfDoc = InstanceType<typeof PDFDocument>;

const PAGE = { width: 841.89, height: 595.28, margin: 28 };
const ROW_H = 56;
const HEAD_H = 28;

const COLS: Array<{ key: string; label: string; width: number }> = [
  { key: "title", label: "Product title", width: 108 },
  { key: "image", label: "Image", width: 50 },
  { key: "materials", label: "Materials", width: 86 },
  { key: "size", label: "Item size", width: 68 },
  { key: "unit", label: "Unit", width: 36 },
  { key: "qty", label: "Qty", width: 32 },
  { key: "ctn", label: "Set/pc per Ctn", width: 52 },
  { key: "cbm", label: "CBM", width: 48 },
  { key: "fob", label: "Set price (FOB)", width: 62 },
  { key: "hq", label: "40' HQ cap.", width: 52 },
  { key: "comments", label: "Comments", width: 0 },
];

const colWidths = () => {
  const inner = PAGE.width - PAGE.margin * 2;
  const assigned = COLS.reduce((sum, col) => sum + col.width, 0);
  return COLS.map((col) => (col.key === "comments" ? inner - assigned : col.width));
};

const resolveUrl = (url?: string) => {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  const base = env.APP_PUBLIC_URL.replace(/\/$/, "");
  return url.startsWith("/") ? `${base}${url}` : `${base}/${url}`;
};

const fetchBuffer = async (url?: string): Promise<Buffer | null> => {
  const href = resolveUrl(url);
  if (!href) return null;
  try {
    const response = await fetch(href, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const type = response.headers.get("content-type") || "";
    if (!type.includes("image") && !href.match(/\.(png|jpe?g|webp|gif)$/i)) return null;
    return Buffer.from(await response.arrayBuffer());
  } catch {
    return null;
  }
};

const cellText = (
  doc: PdfDoc,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: { bold?: boolean; align?: "left" | "center" | "right"; size?: number },
) => {
  doc
    .font(opts?.bold ? "Helvetica-Bold" : "Helvetica")
    .fontSize(opts?.size ?? 7)
    .fillColor("#1a1a1a")
    .text(text || "—", x + 3, y + 4, {
      width: w - 6,
      height: h - 8,
      align: opts?.align ?? "left",
      ellipsis: true,
    });
};

const drawTableHeader = (doc: PdfDoc, y: number, accent: string) => {
  const widths = colWidths();
  let x = PAGE.margin;
  doc.save();
  doc.rect(PAGE.margin, y, PAGE.width - PAGE.margin * 2, HEAD_H).fill(accent);
  COLS.forEach((col, index) => {
    const w = widths[index];
    doc
      .font("Helvetica-Bold")
      .fontSize(6.5)
      .fillColor("#ffffff")
      .text(col.label, x + 3, y + 8, { width: w - 6, align: "left" });
    x += w;
  });
  doc.restore();
  return y + HEAD_H;
};

const populated = (item: IQuotationItem) =>
  item.product && typeof item.product === "object"
    ? (item.product as {
        itemCode?: string;
        sku?: string;
        images?: Array<string | { url?: string }>;
        materials?: unknown;
        containerCapacity?: { fortyFoot?: number };
        unitsPerBox?: number;
        variants?: Array<{ dimensions?: string; widthCm?: number; heightCm?: number; depthCm?: number }>;
      })
    : undefined;


/** "Size L · Natural · 300 gr · Branded: front, back" for the remarks column. */
const variantText = (variant?: IQuotationItem["variant"]) => {
  if (!variant) return "";
  return [
    variant.size && variant.size !== "ONE" ? `Size ${variant.size}` : "",
    variant.color ?? "",
    variant.weight ? `${variant.weight} gr` : "",
    variant.customization === "branded"
      ? `Branded${variant.customizationSides?.length ? `: ${variant.customizationSides.join(", ")}` : ""}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
};

export async function buildQuotationPdf(
  quotation: IQuotation,
  templateInput?: IQuotationPdfTemplate,
): Promise<Buffer> {
  const template = { ...defaultQuotationPdfTemplate(), ...templateInput };
  const accent = template.accentColor || "#3d5a45";
  const currency = quotation.currency || "EUR";
  const logo = await fetchBuffer(template.logoUrl);
  const itemImages = await Promise.all(
    quotation.items.map(async (item) => {
      const fromItem = item.image;
      const fromProduct = populated(item)?.images?.[0];
      const url =
        fromItem ||
        (typeof fromProduct === "string" ? fromProduct : fromProduct?.url);
      return fetchBuffer(url);
    }),
  );

  const FOOTER_H = 20;
  const pageMargins = {
    top: PAGE.margin,
    left: PAGE.margin,
    right: PAGE.margin,
    bottom: FOOTER_H,
  };
  const contentBottom = PAGE.height - FOOTER_H;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margins: pageMargins,
      bufferPages: true,
      info: {
        Title: `${template.documentTitle} ${quotation.quotationNumber}`,
        Author: template.companyName,
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk as Buffer));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const paintFooter = () => {
      const previous = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#666")
        .text(
          `${template.footerNote || "Thank you for your business."}  ·  ${template.companyName}`,
          PAGE.margin,
          PAGE.height - 14,
          {
            width: PAGE.width - PAGE.margin * 2,
            align: "center",
            lineBreak: false,
          },
        );
      doc.page.margins.bottom = previous;
    };

    const addContentPage = () => {
      doc.addPage({ size: "A4", layout: "landscape", margins: pageMargins });
    };

    const headerBlock = () => {
      let y = PAGE.margin;
      if (logo) {
        try {
          doc.image(logo, PAGE.margin, y, { fit: [110, 48] });
        } catch {
          /* skip broken logo */
        }
      }
      doc
        .font("Helvetica-Bold")
        .fontSize(16)
        .fillColor(accent)
        .text(template.companyName || "GBL Jute", PAGE.margin + (logo ? 120 : 0), y, {
          width: 280,
        });
      doc.font("Helvetica").fontSize(8).fillColor("#333");
      const companyLines = [
        template.address,
        [template.phone, template.email].filter(Boolean).join("  ·  "),
        template.website,
        template.taxId ? `VAT / Tax ID: ${template.taxId}` : "",
      ]
        .map((line) => line?.trim())
        .filter(Boolean);
      doc.text(companyLines.join("\n"), PAGE.margin + (logo ? 120 : 0), y + 20, {
        width: 300,
        lineGap: 1.5,
      });

      doc.font("Helvetica-Bold").fontSize(18).fillColor(accent).text(
        template.documentTitle || "Quotation",
        PAGE.width - PAGE.margin - 260,
        y,
        { width: 260, align: "right" },
      );
      doc.font("Helvetica").fontSize(9).fillColor("#111");
      const date = quotation.createdAt
        ? new Date(quotation.createdAt).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      const valid = quotation.validUntil
        ? new Date(quotation.validUntil).toISOString().slice(0, 10)
        : "";
      const meta = [
        `No. ${quotation.quotationNumber}`,
        `Date: ${date}`,
        valid ? `Valid until: ${valid}` : "",
        `Currency: ${currency}`,
        template.incoterms ? `Incoterms: ${template.incoterms}` : "",
        template.currencyNote,
      ]
        .filter(Boolean)
        .join("\n");
      doc.text(meta, PAGE.width - PAGE.margin - 260, y + 24, { width: 260, align: "right", lineGap: 1.5 });
      return 96;
    };

    let y = headerBlock();
    const ensureSpace = (needed: number) => {
      if (y + needed <= contentBottom) return;
      addContentPage();
      y = PAGE.margin;
    };

    doc.font("Helvetica-Bold").fontSize(9).fillColor(accent).text("Buyer / Consignee", PAGE.margin, y);
    doc.font("Helvetica").fontSize(8).fillColor("#111");
    const clientLines = [
      quotation.client.company || quotation.client.name,
      quotation.client.name,
      quotation.client.email,
      quotation.client.phone,
      quotation.client.address,
      quotation.client.taxId ? `Tax ID: ${quotation.client.taxId}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    doc.text(clientLines, PAGE.margin, y + 12, { width: 320, lineGap: 1.2 });

    doc.font("Helvetica-Bold").fontSize(9).fillColor(accent).text("Commercial terms", PAGE.margin + 360, y);
    doc.font("Helvetica").fontSize(8).fillColor("#111");
    doc.text(
      [
        template.paymentTerms ? `Payment: ${template.paymentTerms}` : "",
        template.leadTime ? `Lead time: ${template.leadTime}` : "",
        template.preparedBy ? `Prepared by: ${template.preparedBy}` : "",
      ]
        .filter(Boolean)
        .join("\n") || "—",
      PAGE.margin + 360,
      y + 12,
      { width: 420, lineGap: 1.2 },
    );

    y = 168;
    y = drawTableHeader(doc, y, accent);
    const widths = colWidths();

    quotation.items.forEach((item, index) => {
      if (y + ROW_H > contentBottom) {
        addContentPage();
        y = drawTableHeader(doc, PAGE.margin, accent);
      }
      let x = PAGE.margin;
      if (index % 2 === 1) {
        doc.save();
        doc.rect(PAGE.margin, y, PAGE.width - PAGE.margin * 2, ROW_H).fill("#f6f4ef");
        doc.restore();
      }
      doc.save();
      doc.lineWidth(0.4).strokeColor("#d9d4c8");
      doc.rect(PAGE.margin, y, PAGE.width - PAGE.margin * 2, ROW_H).stroke();
      doc.restore();

      const prod = populated(item);
      const title = item.itemCode
        ? `${item.name}\n${item.itemCode}`
        : item.name;
      const materials =
        item.materials ||
        (typeof prod?.materials === "string" ? prod.materials : "") ||
        "—";
      const size = item.itemSize || "—";
      const ctn = item.unitsPerCtn ?? prod?.unitsPerBox;
      const hq = item.fortyHqCapacity ?? prod?.containerCapacity?.fortyFoot;

      COLS.forEach((col, colIndex) => {
        const w = widths[colIndex];
        if (col.key === "image") {
          const buf = itemImages[index];
          if (buf) {
            try {
              doc.image(buf, x + 4, y + 6, { fit: [w - 8, ROW_H - 12] });
            } catch {
              cellText(doc, "—", x, y, w, ROW_H, { align: "center" });
            }
          } else {
            cellText(doc, "—", x, y, w, ROW_H, { align: "center" });
          }
        } else if (col.key === "title") {
          cellText(doc, title, x, y, w, ROW_H, { bold: true, size: 7.5 });
        } else if (col.key === "materials") {
          cellText(doc, String(materials), x, y, w, ROW_H);
        } else if (col.key === "size") {
          cellText(doc, String(size), x, y, w, ROW_H);
        } else if (col.key === "unit") {
          cellText(doc, item.unitType, x, y, w, ROW_H, { align: "center" });
        } else if (col.key === "qty") {
          cellText(doc, String(item.quantity), x, y, w, ROW_H, { align: "center", bold: true });
        } else if (col.key === "ctn") {
          cellText(doc, ctn ? String(ctn) : "—", x, y, w, ROW_H, { align: "center" });
        } else if (col.key === "cbm") {
          cellText(doc, item.lineCbm.toFixed(4), x, y, w, ROW_H, { align: "right" });
        } else if (col.key === "fob") {
          const onRequest = item.priceSource === "on-request";
          cellText(doc, onRequest ? "On request" : `${item.unitPrice.toFixed(2)} ${currency}`, x, y, w, ROW_H, {
            align: "right",
            bold: true,
          });
        } else if (col.key === "hq") {
          cellText(doc, hq ? String(hq) : "—", x, y, w, ROW_H, { align: "center" });
        } else {
          const customized = item.customizedModules?.filter((key) => key !== "proposal") ?? [];
          cellText(
            doc,
            [variantText(item.variant), item.setSummary, customized.length ? `Customized: ${customized.join(", ")}` : "", item.notes]
              .filter(Boolean)
              .join(" · ") || "—",
            x, y, w, ROW_H,
          );
        }
        x += w;
      });
      y += ROW_H;
    });

    y += 10;
    const innerWidth = PAGE.width - PAGE.margin * 2;
    ensureSpace(18);
    const totalQty = quotation.items.reduce((sum, item) => sum + item.quantity, 0);
    doc.font("Helvetica-Bold").fontSize(10).fillColor("#111");
    doc.text(`Total qty: ${totalQty}`, PAGE.margin, y);
    doc.text(`Total CBM: ${quotation.totalCbm.toFixed(4)}`, PAGE.margin + 140, y);
    doc.text(
      `FOB total: ${quotation.subtotal.toFixed(2)} ${currency}`,
      PAGE.margin + 300,
      y,
    );

    const breakdown = quotation.costBreakdown;
    const shipping = quotation.shippingDetails;
    const mode = quotation.importCostMode;
    const money = (amount: number) => `${amount.toFixed(2)} ${currency}`;
    const textOf = (label: unknown) =>
      typeof label === "string" ? label : String((label as Record<string, string> | undefined)?.en ?? "");
    const portLines = quotation.portCharges ?? [];
    const port = quotation.loadingPort;

    if (port || portLines.length) {
      ensureSpace(30 + portLines.length * 12);
      y += 18;
      doc.font("Helvetica-Bold").fontSize(9).fillColor(accent).text("Loading port", PAGE.margin, y);
      y += 14;
      doc.font("Helvetica").fontSize(8).fillColor("#111");
      if (port) {
        doc.text([port.name, port.code, port.country].filter(Boolean).join(" · "), PAGE.margin, y);
        y += 12;
      }
      portLines.forEach(line => {
        doc.text(`${textOf(line.label)}: ${line.quantity} × ${line.rate.toFixed(2)} = ${money(line.total)}`, PAGE.margin, y);
        y += 12;
      });
    }

    if (mode === "buyer") {
      // Buyers add their own freight and import costs, so the quotation stops at the port.
      ensureSpace(44);
      y += 10;
      doc.font("Helvetica-Bold").fontSize(11).fillColor("#111").text(
        `Total (FOB${portLines.length ? " + port charges" : ""}): ${money(quotation.total || quotation.subtotal)}`,
        PAGE.margin,
        y,
      );
      y += 16;
      doc.font("Helvetica").fontSize(8).fillColor("#555").text(
        "Freight, insurance, customs duty, clearance and VAT are not included.",
        PAGE.margin,
        y,
        { width: innerWidth },
      );
      y += 20;
    } else {
      const methodLabel = shipping?.method
        ? `${shipping.method}${shipping.containerType === "fortyFoot" ? " · 40ft" : shipping.containerType === "twentyFoot" ? " · 20ft" : ""}`
        : "";
      const costRows: Array<readonly [string, number]> = [
        ["FOB merchandise", quotation.subtotal],
        ["Freight", breakdown?.shippingCost ?? 0],
        ["Insurance", breakdown?.insuranceCost ?? 0],
        ["Customs duty", breakdown?.customsDuty ?? 0],
        ["Handling / docs", breakdown?.handlingFees ?? 0],
        ["Agent", breakdown?.agentCommission ?? 0],
      ];
      if (portLines.length) costRows.push(["Port charges", quotation.portChargesTotal ?? 0]);
      if (mode !== "admin-rates") costRows.push(["VAT", breakdown?.vatAmount ?? 0]);
      const costBlockH = 16 + (methodLabel ? 12 : 0) + Math.ceil(costRows.length / 2) * 12 + 44;
      y += 18;
      ensureSpace(costBlockH);
      doc.font("Helvetica-Bold").fontSize(9).fillColor(accent).text(
        mode === "admin-rates" ? "Import / landed cost (estimate)" : "Import / landed cost",
        PAGE.margin,
        y,
      );
      y += 14;
      doc.font("Helvetica").fontSize(8).fillColor("#111");
      if (methodLabel) {
        doc.text(`Shipping: ${methodLabel}`, PAGE.margin, y);
        y += 12;
      }
      const colW = innerWidth / 2;
      costRows.forEach(([label, amount], index) => {
        const col = index % 2;
        const row = Math.floor(index / 2);
        doc.text(`${label}: ${money(amount)}`, PAGE.margin + col * colW, y + row * 12);
      });
      y += Math.ceil(costRows.length / 2) * 12 + 4;
      if (mode === "admin-rates") {
        doc.font("Helvetica-Bold").fontSize(11).text(`Landed total excl. VAT: ${money(quotation.total)}`, PAGE.margin, y);
        y += 16;
        doc.font("Helvetica").fontSize(8).fillColor("#555").text(
          `VAT (shown separately; reclaimable for VAT-registered businesses): ${money(breakdown?.vatAmount ?? 0)}. Estimate only.`,
          PAGE.margin,
          y,
          { width: innerWidth },
        );
        doc.fillColor("#111");
        y += 20;
      } else {
        const landedTotal = breakdown?.totalCost || quotation.total || quotation.subtotal;
        doc.font("Helvetica-Bold").fontSize(11).text(`Landed total: ${money(landedTotal)}`, PAGE.margin, y);
        y += 20;
      }
    }
    doc.fillColor("#111");

    if (template.showBankDetails && (template.bankName || template.bankIban || template.bankAccount)) {
      ensureSpace(36);
      doc.font("Helvetica-Bold").fontSize(9).fillColor(accent).text("Bank details", PAGE.margin, y);
      doc.font("Helvetica").fontSize(8).fillColor("#111");
      doc.text(
        [
          template.bankName,
          template.bankAccount ? `Account: ${template.bankAccount}` : "",
          template.bankIban ? `IBAN: ${template.bankIban}` : "",
          template.bankSwift ? `SWIFT: ${template.bankSwift}` : "",
        ]
          .filter(Boolean)
          .join("   ·   "),
        PAGE.margin,
        y + 12,
        { width: innerWidth },
      );
      y += 32;
    }

    if (template.terms) {
      doc.font("Helvetica").fontSize(7.5);
      const termsH = 22 + doc.heightOfString(template.terms, { width: innerWidth, lineGap: 1.4 });
      ensureSpace(Math.min(termsH, 48));
      doc.font("Helvetica-Bold").fontSize(9).fillColor(accent).text("Terms & conditions", PAGE.margin, y);
      doc.font("Helvetica").fontSize(7.5).fillColor("#333");
      doc.text(template.terms, PAGE.margin, y + 12, {
        width: innerWidth,
        lineGap: 1.4,
      });
      y = doc.y + 8;
    }

    if (quotation.notes) {
      doc.font("Helvetica").fontSize(8);
      const notesH = 22 + doc.heightOfString(quotation.notes, { width: innerWidth });
      ensureSpace(Math.min(notesH, 40));
      doc.font("Helvetica-Bold").fontSize(9).fillColor(accent).text("Order notes", PAGE.margin, y);
      doc.font("Helvetica").fontSize(8).fillColor("#111").text(quotation.notes, PAGE.margin, y + 12, {
        width: innerWidth,
      });
    }

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      paintFooter();
    }
    doc.end();
  });
}
