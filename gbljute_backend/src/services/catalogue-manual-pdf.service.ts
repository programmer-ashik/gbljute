import { CatalogueManualPdf } from "../models/catalogue-manual-pdf.model.js";
import { ApiError } from "../utils/api-error.js";

export const MAX_MANUAL_PDF_BYTES = 25 * 1024 * 1024;

export const manualPdfScope = (categorySlug?: string) =>
  categorySlug ? `category:${categorySlug}` : "full";

export const safeManualPdfFilename = (filename: string) =>
  filename.replace(/[\r\n"]/g, "").replace(/[^\x20-\x7E]/g, "_").slice(0, 180) || "catalogue.pdf";

export const storeCatalogueManualPdf = async (
  data: Buffer,
  filename: string,
  categorySlug?: string,
) => {
  if (data.length < 5 || data.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new ApiError(415, "Upload a valid PDF file", "INVALID_PDF");
  }
  if (data.length > MAX_MANUAL_PDF_BYTES) {
    throw new ApiError(413, "PDF must be 25 MB or smaller", "PDF_TOO_LARGE");
  }

  const scope = manualPdfScope(categorySlug);
  await CatalogueManualPdf.findOneAndUpdate(
    { scope },
    {
      scope,
      categorySlug: categorySlug || undefined,
      filename: safeManualPdfFilename(filename),
      data,
      contentType: "application/pdf",
    },
    { upsert: true, new: true, runValidators: true },
  );
  return { scope, categorySlug: categorySlug || null, filename: safeManualPdfFilename(filename) };
};

export const readCatalogueManualPdf = async (categorySlug?: string) => {
  const row = await CatalogueManualPdf.findOne({
    scope: manualPdfScope(categorySlug),
  }).select("filename data").lean();
  if (!row) return null;
  return {
    filename: safeManualPdfFilename(row.filename),
    data: Buffer.from(row.data),
  };
};

export const deleteCatalogueManualPdf = async (categorySlug?: string) =>
  CatalogueManualPdf.deleteOne({ scope: manualPdfScope(categorySlug) });
