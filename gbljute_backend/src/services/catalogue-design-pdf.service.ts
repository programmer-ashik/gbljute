import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Response } from "express";
import type { SupportedLocale } from "../constants/locales.js";
import { ApiError } from "../utils/api-error.js";
import type { CatalogueDesign } from "../validations/catalogue-design.validation.js";
import { readEditorialPages } from "./catalogue-editorial.service.js";
import { inlineImages, resolveChromeExecutable } from "./catalogue-editorial-pdf.service.js";
import { buildDesignHtml, type DesignContact } from "./catalogue-design-html.service.js";
import { editorialPlaceholderHtml } from "./catalogue-editorial-html.service.js";
import { cataloguePublicBase, catalogueQrPng } from "./family-catalogue-qr.service.js";
import QRCode from "qrcode";
import { cmsService } from "./cms.service.js";
import { readCatalogueManualPdf } from "./catalogue-manual-pdf.service.js";
import { readCatalogueDesign } from "./catalogue-design.service.js";

const run = promisify(execFile);
const PREVIEW_PRODUCT_PAGES = 3;

async function readContact(language: SupportedLocale): Promise<DesignContact> {
  try {
    const content = await cmsService.getPublicContent(language);
    return {
      phones: content.contact.phones.map(p => ({ label: p.label, number: p.number })),
      emails: content.contact.emails.map(e => ({ label: e.label, address: e.address })),
      addresses: content.contact.addresses.map(a => ({ title: a.title, lines: a.lines })),
    };
  } catch {
    return { phones: [], emails: [], addresses: [] };
  }
}

const qrDataUrl = async (url: string) => `data:image/png;base64,${(await catalogueQrPng(url)).toString("base64")}`;
const qrColored = (url: string, dark: string, light: string) =>
  QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 1, width: 512, color: { dark: `${dark}ff`, light: `${light}ff` } });

/** HTML for the admin's live preview: remote image URLs stay as they are, product pages are limited. */
export async function buildDesignPreviewHtml(design: CatalogueDesign, language: SupportedLocale, category?: string) {
  const [data, contact] = await Promise.all([readEditorialPages(language, category), readContact(language)]);
  return buildDesignHtml(design, data, {
    language,
    siteUrl: cataloguePublicBase(),
    contact,
    qr: qrDataUrl,
    qrColored,
    preview: { maxProductPages: PREVIEW_PRODUCT_PAGES },
  });
}

/** Full printable PDF built from a design (saved or unsaved). Needs Chrome on the server. */
export async function renderDesignPdf(design: CatalogueDesign, language: SupportedLocale, category?: string): Promise<Buffer> {
  const executable = await resolveChromeExecutable();
  if (!executable) throw new ApiError(503, "PDF renderer unavailable: CHROME_EXECUTABLE_PATH is not configured");
  const [data, contact] = await Promise.all([readEditorialPages(language, category), readContact(language)]);
  // A photo that fails to download is replaced by a box in the PDF's language.
  const placeholder = editorialPlaceholderHtml(design.brand.name, language);
  const html = await inlineImages(await buildDesignHtml(design, data, { language, siteUrl: cataloguePublicBase(), contact, qr: qrDataUrl, qrColored }), placeholder);
  const directory = await mkdtemp(join(tmpdir(), "gbl-design-"));
  try {
    const htmlFile = join(directory, "catalogue.html");
    const pdfFile = join(directory, "catalogue.pdf");
    await writeFile(htmlFile, html, "utf8");
    await run(executable, [
      "--headless", "--disable-gpu", "--no-pdf-header-footer",
      ...(process.env.CHROME_NO_SANDBOX === "true" ? ["--no-sandbox"] : []),
      `--print-to-pdf=${pdfFile}`, `file://${htmlFile}`,
    ], { timeout: 90000, maxBuffer: 1024 * 1024 });
    return await readFile(pdfFile);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/** Public "Download PDF": an uploaded manual PDF wins; otherwise the saved design is rendered. */
export async function streamDesignPdf(res: Response, language: SupportedLocale, category?: string) {
  const manualPdf = await readCatalogueManualPdf(category);
  if (manualPdf) {
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${manualPdf.filename.replaceAll('"', "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.send(manualPdf.data);
    return;
  }
  const bytes = await renderDesignPdf(await readCatalogueDesign(), language, category);
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${category ? "category-catalogue" : "full-catalogue"}.pdf"`,
    "Cache-Control": "private, no-store",
  });
  res.send(bytes);
}
