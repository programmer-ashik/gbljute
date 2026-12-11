import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../utils/async-handler.js";
import { validate } from "../middlewares/validate.middleware.js";
import { catalogueQrSvg, catalogueQrUrl } from "../services/family-catalogue-qr.service.js";
import { streamFamilyCataloguePdf } from "../services/family-catalogue-pdf.service.js";
import { Product } from "../models/product.model.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
import { ApiError } from "../utils/api-error.js";
import { cataloguePriceCode } from "../utils/catalogue-price-code.js";
import { readCatalogue } from "../services/family-catalogue.service.js";
import { readCatalogueTemplate } from "../services/catalogue-template.service.js";

import { readEditorialConfig, readEditorialPages, updateEditorialConfig } from "../services/catalogue-editorial.service.js";
import { streamEditorialPdf } from "../services/catalogue-editorial-pdf.service.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";

const textField = z.string().trim().max(1000);
const imageField = z.string().trim().max(2048).refine(value => !value || /^https:\/\//.test(value), "Use an HTTPS image URL");
const configSchema = z.object({
  cover: z.object({ yearLabel: textField, mainTitle: textField, subtitle: textField, heroImage: imageField, leftDecorImage: imageField, rightDecorImage: imageField, footerBrand: textField, footerEmail: textField, footerAddress: textField }).strict(),
  overview: z.object({ blocks: z.array(z.object({ titleHighlight: textField, titleRest: textField, description: textField, image: imageField, bgVariant: z.enum(["cream", "sand"]) }).strict()).max(4) }).strict(),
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
router.get("/config", asyncHandler(async (_req, res) => { res.json(await readEditorialConfig()); }));
router.put("/config", writeLimiter, authMiddleware, authorize("admin"), validate(z.object({ body: configSchema })), asyncHandler(async (req, res) => {
  res.json(await updateEditorialConfig(configSchema.parse(req.body)));
}));
router.get("/pages", validate(z.object({ query: z.object({ category: z.string().max(200).optional() }).strict() })), asyncHandler(async (req, res) => {
  res.json(await readEditorialPages(req.language ?? "en", req.query.category as string | undefined));
}));
router.get("/export-pdf", validate(z.object({ query: z.object({ category: z.string().max(200).optional() }).strict() })), asyncHandler(async (req, res) => {
  await streamEditorialPdf(res, req.language ?? "en", req.query.category as string | undefined);
}));
router.get("/template", asyncHandler(async (_req, res) => {
  res.json(await readCatalogueTemplate());
}));
router.get("/staff/prices", authMiddleware, authorize("admin", "super_admin"),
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
router.get("/staff/pdf", authMiddleware, authorize("admin", "super_admin"),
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
