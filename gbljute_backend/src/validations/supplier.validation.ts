import { z } from "zod";
import { idSchema } from "./common.validation.js";
import { PRICE_REQUEST_STATUSES } from "../models/price-request.model.js";

const text = (max: number) => z.string().trim().max(max).optional();

const supplierBody = z.object({
  name: z.string().trim().min(2).max(120),
  contactName: text(120),
  phone: text(40),
  whatsapp: text(40),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  address: text(400),
  country: z.string().trim().min(2).max(80).optional(),
  categories: z.array(idSchema).max(100).optional(),
  notes: text(2000),
  active: z.boolean().optional(),
});

export const createSupplierSchema = z.object({ body: supplierBody });
export const updateSupplierSchema = z.object({ params: z.object({ id: idSchema }), body: supplierBody.partial() });
export const supplierIdSchema = z.object({ params: z.object({ id: idSchema }) });
export const listSuppliersSchema = z.object({ query: z.object({ search: z.string().trim().max(100).optional() }) });

const lineBody = z.object({
  productId: idSchema,
  sku: z.string().trim().max(80).optional(),
  printFinish: text(300),
  packing: text(300),
  note: text(1000),
});

const requestBody = z.object({
  title: z.string().trim().min(2).max(160),
  portName: text(120),
  tiers: z.array(z.number().int().min(1).max(10_000_000)).max(5)
    .refine((tiers) => new Set(tiers).size === tiers.length, "Each quantity tier once")
    .transform((tiers) => [...tiers].sort((a, b) => a - b))
    .optional(),
  deadline: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
  replyTo: text(300),
  packing: text(300),
  notes: text(2000),
  lines: z.array(lineBody).max(300).optional(),
  supplierIds: z.array(idSchema).max(30).optional(),
});

export const createPriceRequestSchema = z.object({ body: requestBody });
export const updatePriceRequestSchema = z.object({ params: z.object({ id: idSchema }), body: requestBody.partial() });
export const priceRequestIdSchema = z.object({ params: z.object({ id: idSchema }) });
export const priceRequestStatusSchema = z.object({
  params: z.object({ id: idSchema }),
  body: z.object({ status: z.enum(PRICE_REQUEST_STATUSES) }),
});
export const listPriceRequestsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(PRICE_REQUEST_STATUSES).optional(),
    search: z.string().trim().max(100).optional(),
  }),
});
export const productOptionsSchema = z.object({
  query: z.object({
    search: z.string().trim().max(100).optional(),
    category: idSchema.optional(),
    limit: z.coerce.number().int().min(1).max(200).default(60),
  }),
});
export const priceRequestExcelSchema = z.object({
  params: z.object({ id: idSchema }),
  query: z.object({ supplier: idSchema }),
});
