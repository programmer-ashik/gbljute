import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../utils/async-handler.js";
import { validate } from "../middlewares/validate.middleware.js";
import { catalogueQrSvg, catalogueQrUrl } from "../services/family-catalogue-qr.service.js";
import { streamFamilyCataloguePdf } from "../services/family-catalogue-pdf.service.js";
import { readCatalogue } from "../services/family-catalogue.service.js";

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
