import { requirePermission } from "../middlewares/permission.middleware.js";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../utils/async-handler.js";
import { validate } from "../middlewares/validate.middleware.js";
import { catalogueQrSvg, catalogueQrUrl } from "../services/family-catalogue-qr.service.js";
import { streamFamilyCataloguePdf } from "../services/family-catalogue-pdf.service.js";
import { Product } from "../models/product.model.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { ApiError } from "../utils/api-error.js";
import { cataloguePriceCode } from "../utils/catalogue-price-code.js";
import { readCatalogue } from "../services/family-catalogue.service.js";
import { readCatalogueTemplate } from "../services/catalogue-template.service.js";

import { readEditorialConfig, readEditorialPages, updateEditorialConfig } from "../services/catalogue-editorial.service.js";
import { buildDesignPreviewHtml, renderDesignPdf, streamDesignPdf } from "../services/catalogue-design-pdf.service.js";
import { readCatalogueDesignAdmin, restoreCatalogueDesign, saveCatalogueDesign } from "../services/catalogue-design.service.js";
import { catalogueDesignSchema } from "../validations/catalogue-design.validation.js";
import { SUPPORTED_LOCALES } from "../constants/locales.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import { handleCatalogueTemplateImageUpload } from "../middlewares/catalogue-template-image-upload.middleware.js";
import {
  readCatalogueTemplateImage,
  storeCatalogueTemplateImage,
} from "../services/catalogue-template-image.service.js";
import { isCatalogueTemplateImagePath } from "../utils/catalogue-template-image.js";
import { handleCatalogueManualPdfUpload } from "../middlewares/catalogue-manual-pdf-upload.middleware.js";
import {
  deleteCatalogueManualPdf,
  readCatalogueManualPdf,
  storeCatalogueManualPdf,
} from "../services/catalogue-manual-pdf.service.js";

const textField = z.string().trim().max(1000).default("");
const imageField = z.string().trim().max(2048).refine(
  value => !value || /^https:\/\//.test(value) || isCatalogueTemplateImagePath(value),
  "Use an HTTPS image URL or an uploaded template image",
);
const hexColorField = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex color");
const configSchema = z.object({
  cover: z.object({ yearLabel: textField, mainTitle: textField, subtitle: textField, heroImage: imageField, leftDecorImage: imageField, rightDecorImage: imageField, footerBrand: textField, footerEmail: textField, footerAddress: textField }).strict(),
  overview: z.object({ blocks: z.array(z.object({ titleHighlight: textField, titleRest: textField, description: textField, image: imageField, bgVariant: z.enum(["cream", "sand"]) }).strict()).max(4) }).strict(),
  reader: z.object({
    collectionImage: imageField,
    overviewImage: imageField,
    backgroundImage: imageField,
    backgroundColor: hexColorField,
    pageColor: hexColorField,
    textColor: hexColorField,
    textSize: z.number().int().min(10).max(24),
    fontFamily: z.enum(["serif", "sans", "mono"]),
    header: textField,
    footer: textField,
    overlays: z.array(z.object({ page: z.string().min(1).max(120), text: textField, x: z.number().min(0).max(100), y: z.number().min(0).max(100), size: z.number().int().min(8).max(48), bold: z.boolean() }).strict()).max(100),
    productsPerPage: z.union([z.literal(1), z.literal(2), z.literal(4)]).default(1),
    groupVariants: z.boolean().default(false),
    showAddToQuote: z.boolean().default(false),
    logoImage: imageField.default(""),
  }).strict(),
  contactPage: z.object({ title: textField, subtitle: textField, email: textField, phone: textField, website: textField, address: textField, secondaryInfo: textField, bannerImage: imageField }).strict(),
}).strict();
const router = Router();
const query = z.object({
  category: z.string().max(200).optional(), search: z.string().trim().max(120).optional(),
  sort: z.enum(["name", "newest"]).default("name"),
  page: z.coerce.number().int().positive().max(100000).default(1),
  limit: z.coerce.number().int().positive().max(60).default(24),
  attribute: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]*$/).max(64).optional(),
  value: z.string().max(120).optional(),
  material: z.string().max(80).optional(), color: z.string().max(80).optional(), shape: z.string().max(80).optional(), weave: z.string().max(80).optional(),
  minWidth: z.coerce.number().nonnegative().optional(), maxWidth: z.coerce.number().nonnegative().optional(),
  minWeight: z.coerce.number().nonnegative().optional(), maxWeight: z.coerce.number().nonnegative().optional(),
  minGsm: z.coerce.number().nonnegative().optional(), maxGsm: z.coerce.number().nonnegative().optional(),
  maxMoq: z.coerce.number().nonnegative().optional(), maxLeadTime: z.coerce.number().nonnegative().optional(),
  customizable: z.enum(["true", "false"]).transform(v => v === "true").optional(),
  available: z.enum(["true", "false"]).transform(v => v === "true").optional(),
}).strict();
router.use((_req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });
router.get("/", validate(z.object({ query })), asyncHandler(async (req, res) => {
  res.json(await readCatalogue(query.parse(req.query), req.language ?? "en"));
}));
router.get(
  "/template-images/:id",
  validate(z.object({ params: z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) }) })),
  asyncHandler(async (req, res) => {
    const image = await readCatalogueTemplateImage(String(req.params.id));
    if (!image) throw new ApiError(404, "Template image not found", "IMAGE_NOT_FOUND");
    res.set({
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "cross-origin",
    });
    res.send(Buffer.from(image.data));
  }),
);
router.post(
  "/template-images",
  writeLimiter,
  authMiddleware,
  requirePermission("products:edit"),
  handleCatalogueTemplateImageUpload,
  asyncHandler(async (req, res) => {
    if (!req.file?.buffer) {
      throw new ApiError(400, "Choose a WebP image to upload", "NO_IMAGE");
    }
    const data = await storeCatalogueTemplateImage(req.file.buffer);
    res.status(201).json({ success: true, data });
  }),
);
router.post(
  "/manual-pdfs",
  writeLimiter,
  authMiddleware,
  requirePermission("products:edit"),
  handleCatalogueManualPdfUpload,
  validate(z.object({ body: z.object({ category: z.string().trim().max(200).optional() }).strict() })),
  asyncHandler(async (req, res) => {
    if (!req.file?.buffer) throw new ApiError(400, "Choose a PDF to upload", "NO_PDF");
    const category = typeof req.body.category === "string" && req.body.category.trim()
      ? req.body.category.trim()
      : undefined;
    const data = await storeCatalogueManualPdf(req.file.buffer, req.file.originalname, category);
    res.status(201).json({ success: true, data });
  }),
);
router.get(
  "/manual-pdfs/:category?",
  validate(z.object({ params: z.object({ category: z.string().max(200).optional() }).strict() })),
  asyncHandler(async (req, res) => {
    const category = typeof req.params.category === "string" ? req.params.category : undefined;
    const pdf = await readCatalogueManualPdf(category);
    if (!pdf) throw new ApiError(404, "Manual catalogue PDF not found", "PDF_NOT_FOUND");
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${pdf.filename.replaceAll('"', '')}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.send(pdf.data);
  }),
);
router.delete(
  "/manual-pdfs/:category?",
  writeLimiter,
  authMiddleware,
  requirePermission("products:edit"),
  validate(z.object({ params: z.object({ category: z.string().max(200).optional() }).strict() })),
  asyncHandler(async (req, res) => {
    const category = typeof req.params.category === "string" ? req.params.category : undefined;
    await deleteCatalogueManualPdf(category);
    res.status(204).send();
  }),
);
router.get("/config", asyncHandler(async (_req, res) => { res.json(await readEditorialConfig()); }));
router.put("/config", writeLimiter, authMiddleware, requirePermission("products:edit"), validate(z.object({ body: configSchema })), asyncHandler(async (req, res) => {
  res.json(await updateEditorialConfig(configSchema.parse(req.body)));
}));
router.get("/pages", validate(z.object({ query: z.object({ category: z.string().max(200).optional() }).strict() })), asyncHandler(async (req, res) => {
  res.json(await readEditorialPages(req.language ?? "en", req.query.category as string | undefined));
}));
router.get("/export-pdf", validate(z.object({ query: z.object({ category: z.string().max(200).optional() }).strict() })), asyncHandler(async (req, res) => {
  await streamDesignPdf(res, req.language ?? "en", req.query.category as string | undefined);
}));

/* PDF template designer (admin) */
const designRequest = z.object({
  design: catalogueDesignSchema,
  language: z.enum(SUPPORTED_LOCALES).default("en"),
  category: z.string().trim().max(200).optional(),
}).strict();
router.get("/design", authMiddleware, requirePermission("products:view"), asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await readCatalogueDesignAdmin() });
}));
router.put("/design", writeLimiter, authMiddleware, requirePermission("products:edit"),
  validate(z.object({ body: z.object({ design: catalogueDesignSchema }).strict() })),
  asyncHandler(async (req, res) => {
    const { design } = z.object({ design: catalogueDesignSchema }).parse(req.body);
    res.json({ success: true, data: await saveCatalogueDesign(design, req.user?.id) });
  }));
router.post("/design/restore/:index", writeLimiter, authMiddleware, requirePermission("products:edit"),
  validate(z.object({ params: z.object({ index: z.coerce.number().int().min(0).max(9) }).strict() })),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await restoreCatalogueDesign(Number(req.params.index), req.user?.id) });
  }));
router.post("/design/preview", authMiddleware, requirePermission("products:edit"), validate(z.object({ body: designRequest })),
  asyncHandler(async (req, res) => {
    const { design, language, category } = designRequest.parse(req.body);
    res.type("html").send(await buildDesignPreviewHtml(design, language, category || undefined));
  }));
router.post("/design/test-pdf", writeLimiter, authMiddleware, requirePermission("products:edit"), validate(z.object({ body: designRequest })),
  asyncHandler(async (req, res) => {
    const { design, language, category } = designRequest.parse(req.body);
    const bytes = await renderDesignPdf(design, language, category || undefined);
    res.set({ "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="catalogue-test.pdf"', "Cache-Control": "private, no-store" });
    res.send(bytes);
  }));
router.get("/template", asyncHandler(async (_req, res) => {
  res.json(await readCatalogueTemplate());
}));
router.get("/staff/prices", authMiddleware, requirePermission("products:view"),
  validate(z.object({ query: z.object({ skus: z.string().max(2000) }).strict() })),
  asyncHandler(async (req, res) => {
    const skus = String(req.query.skus).split(",").map(s => s.trim()).filter(Boolean);
    if (!skus.length || skus.length > 60 || skus.some(s => s.length > 120)) {
      throw new ApiError(400, "Invalid SKU list");
    }
    const rows = await Product.find({ lifecycle: { $nin: ["draft", "archived"] }, isActive: true,
      "variants.sku": { $in: skus } }).select("variants.sku variants.price").lean();
    const allowed = new Set(skus);
    res.json({ data: rows.flatMap(row => (row.variants ?? []).filter(v => allowed.has(v.sku)).map(v => ({
      sku: v.sku, price: v.price, currency: "EUR", priceCode: cataloguePriceCode(v.price),
    }))) });
  }));
router.get("/qr.svg", validate(z.object({ query: z.object({
  target: z.enum(["catalogue","category","product","pdf"]), category: z.string().max(200).optional(),
  sku: z.string().max(200).optional(), code: z.string().regex(/^[A-Za-z0-9_-]{3,48}$/).optional(),
  download: z.enum(["true","false"]).optional(),
}).strict() })), asyncHandler(async (req,res) => {
  const q=req.query;
  const url=await catalogueQrUrl(q.target as "catalogue"|"category"|"product"|"pdf",req.language??"en",q.category as string|undefined,q.sku as string|undefined,q.code as string|undefined);
  res.type("image/svg+xml");
  res.set("Content-Security-Policy","default-src 'none'; style-src 'unsafe-inline'");
  if(q.download==="true")res.set("Content-Disposition",'attachment; filename="catalogue-qr.svg"');
  res.send(await catalogueQrSvg(url));
}));
router.get("/staff/pdf", authMiddleware, requirePermission("products:view"),
  validate(z.object({ query: z.object({ category: z.string().max(200).optional() }).strict() })),
  asyncHandler(async (req, res) => {
    await streamFamilyCataloguePdf(res, req.language ?? "en", req.query.category as string | undefined, undefined, true);
  }));
router.get("/pdf", validate(z.object({ query: z.object({ category: z.string().max(200).optional() }).strict() })), asyncHandler(async (req,res) => {
  await streamFamilyCataloguePdf(res, req.language ?? "en", req.query.category as string | undefined);
}));
router.get("/variants/:sku/spec-sheet", validate(z.object({ params: z.object({sku:z.string().min(1).max(200)}) })), asyncHandler(async (req,res) => {
  await streamFamilyCataloguePdf(res, req.language ?? "en", undefined, String(req.params.sku));
}));
router.get("/variants/:sku", validate(z.object({ params: z.object({ sku: z.string().min(1).max(200) }) })),
  asyncHandler(async (req, res) => {
    const result = await readCatalogue({ page: 1, limit: 1, sort: "name" }, req.language ?? "en", String(req.params.sku));
    res.json(result.data[0]);
  }));
export default router;
