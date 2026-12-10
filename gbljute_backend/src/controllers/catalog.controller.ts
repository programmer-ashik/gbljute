import { Request, Response } from "express";
import { CatalogService } from "../services/catalog.service.js";
import {
  buildCatalogPdf,
  buildSpecSheetPdf,
} from "../services/catalog-pdf.service.js";
import { asyncHandler } from "../utils/async-handler.js";
import { param } from "../utils/params.js";
import { ApiError } from "../utils/api-error.js";
import { cacheGet, cacheSet } from "../config/redis.js";
import { CATALOG_LIMITS } from "../constants/catalog-aliases.js";
import type { SupportedLocale } from "../constants/locales.js";
import type {
  CatalogPdfQuery,
  CatalogTrackBody,
  ListCatalogQuery,
} from "../validations/catalog.validation.js";

const MAX_CACHED_PDF_BYTES = 8 * 1024 * 1024;
const PDF_CACHE_TTL_SECONDS = 900;

const requestLanguage = (req: Request): SupportedLocale =>
  (req.language ?? "en") as SupportedLocale;

/** Built-in PDF fonts only cover Latin scripts, so Arabic requests get English. */
const pdfLanguage = (req: Request): SupportedLocale => {
  const language = requestLanguage(req);
  return language === "ar" ? "en" : language;
};

const safeToken = (value: string | undefined, fallback: string): string =>
  (value ?? fallback)
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_")
    .slice(0, 60) || fallback;

const readPdfCache = async (key: string): Promise<Buffer | null> => {
  try {
    const hit = await cacheGet<{ b64: string }>(key);
    return hit ? Buffer.from(hit.b64, "base64") : null;
  } catch {
    return null;
  }
};

const writePdfCache = async (key: string, buffer: Buffer): Promise<void> => {
  if (buffer.length > MAX_CACHED_PDF_BYTES) return;
  try {
    await cacheSet(key, { b64: buffer.toString("base64") }, PDF_CACHE_TTL_SECONDS);
  } catch {
    /* cache is best-effort */
  }
};

const sendPdf = (res: Response, buffer: Buffer, filename: string, download: boolean) => {
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `${download ? "attachment" : "inline"}; filename="${filename}"`,
  );
  res.setHeader("Cache-Control", "public, max-age=300");
  res.status(200).send(buffer);
};

export class CatalogController {
  constructor(private catalogService: CatalogService) {}

  list = asyncHandler(async (req: Request, res: Response) => {
    const data = await this.catalogService.list(
      req.query as unknown as ListCatalogQuery,
      requestLanguage(req),
    );
    res.status(200).json({ success: true, data });
  });

  categories = asyncHandler(async (req: Request, res: Response) => {
    const data = await this.catalogService.categories(requestLanguage(req));
    res.status(200).json({ success: true, data });
  });

  book = asyncHandler(async (req: Request, res: Response) => {
    const { category } = req.query as { category?: string };
    const data = await this.catalogService.book({ category }, requestLanguage(req));
    res.status(200).json({ success: true, data });
  });

  compare = asyncHandler(async (req: Request, res: Response) => {
    const { ids } = req.query as unknown as { ids: string[] };
    const data = await this.catalogService.compare(ids, requestLanguage(req));
    res.status(200).json({ success: true, data });
  });

  pdf = asyncHandler(async (req: Request, res: Response) => {
    const query = req.query as unknown as CatalogPdfQuery;
    const language = pdfLanguage(req);
    const categoryToken = safeToken(query.category, "all");
    const stamp = await this.catalogService.stamp({ category: query.category }, language);
    const cacheKey = `catalog:pdf:${language}:${categoryToken}:${stamp}`;

    let buffer = await readPdfCache(cacheKey);
    if (!buffer) {
      const book = await this.catalogService.book(
        { category: query.category },
        language,
        CATALOG_LIMITS.pdfMaxItems,
      );
      if (book.totalItems === 0) {
        throw new ApiError(404, "No products found for this catalogue", "NOT_FOUND");
      }
      buffer = await buildCatalogPdf(book, language);
      await writePdfCache(cacheKey, buffer);
    }

    sendPdf(
      res,
      buffer,
      `gbl-jute-catalogue-${categoryToken}-${language}.pdf`,
      query.download === true,
    );
  });

  specSheet = asyncHandler(async (req: Request, res: Response) => {
    const { download } = req.query as unknown as { download?: boolean };
    const language = pdfLanguage(req);
    const item = await this.catalogService.item(param(req, "id"), language);
    const cacheKey = `catalog:spec:${language}:${item.id}:${item.updatedAt}`;

    let buffer = await readPdfCache(cacheKey);
    if (!buffer) {
      const branding = await this.catalogService.branding();
      buffer = await buildSpecSheetPdf(item, branding, language);
      await writePdfCache(cacheKey, buffer);
    }

    sendPdf(
      res,
      buffer,
      `${safeToken(item.itemCode || item.slug, "product")}-spec-sheet-${language}.pdf`,
      download === true,
    );
  });

  track = asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as CatalogTrackBody;
    await this.catalogService.track({
      type: body.type,
      qr: body.qr,
      mkt: body.mkt,
      category: body.category,
      productId: body.productId,
      visitorId: req.visitorId ?? "anonymous",
      language: requestLanguage(req),
    });
    res.status(202).json({ success: true });
  });

  analytics = asyncHandler(async (req: Request, res: Response) => {
    const { days } = req.query as unknown as { days: number };
    const data = await this.catalogService.analytics(days);
    res.status(200).json({ success: true, data });
  });
}
