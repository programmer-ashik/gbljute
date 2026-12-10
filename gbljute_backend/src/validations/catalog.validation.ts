import { z } from "zod";
import { idSchema, languageSchema, booleanQuery } from "./common.validation.js";
import { CATALOG_EVENT_TYPES } from "../models/catalog-event.model.js";
import { CATALOG_LIMITS } from "../constants/catalog-aliases.js";

/** QR / marketer codes are short, URL-safe tokens. */
const attributionCode = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .regex(/^[a-zA-Z0-9_.-]+$/, "Invalid code")
  .optional();

const categoryParam = z.string().trim().min(1).max(200).optional();

export const catalogSortSchema = z
  .enum(["newest", "name", "price_asc", "price_desc", "moq"])
  .default("newest");

export const listCatalogQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(CATALOG_LIMITS.listMax).default(24),
    category: categoryParam,
    search: z.string().trim().min(1).max(120).optional(),
    customizable: booleanQuery,
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    maxMoq: z.coerce.number().int().positive().optional(),
    sort: catalogSortSchema,
    lang: languageSchema,
  }),
});

export const catalogCategoriesQuerySchema = z.object({
  query: z.object({ lang: languageSchema }),
});

export const catalogBookQuerySchema = z.object({
  query: z.object({
    category: categoryParam,
    lang: languageSchema,
  }),
});

export const catalogPdfQuerySchema = z.object({
  query: z.object({
    category: categoryParam,
    lang: languageSchema,
    download: booleanQuery,
  }),
});

export const catalogCompareQuerySchema = z.object({
  query: z.object({
    ids: z
      .string()
      .min(1)
      .transform((value) =>
        [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))],
      )
      .pipe(
        z.array(idSchema).min(CATALOG_LIMITS.compareMin).max(CATALOG_LIMITS.compareMax),
      ),
    lang: languageSchema,
  }),
});

export const catalogSpecSheetSchema = z.object({
  params: z.object({ id: z.string().trim().min(1).max(220) }),
  query: z.object({ lang: languageSchema, download: booleanQuery }),
});

export const catalogTrackSchema = z.object({
  body: z.object({
    type: z.enum(CATALOG_EVENT_TYPES),
    qr: attributionCode,
    mkt: attributionCode,
    category: categoryParam,
    productId: idSchema.optional(),
  }),
});

export const catalogAnalyticsQuerySchema = z.object({
  query: z.object({
    days: z.coerce.number().int().min(1).max(365).default(30),
  }),
});

export type ListCatalogQuery = z.infer<typeof listCatalogQuerySchema>["query"];
export type CatalogPdfQuery = z.infer<typeof catalogPdfQuerySchema>["query"];
export type CatalogTrackBody = z.infer<typeof catalogTrackSchema>["body"];
