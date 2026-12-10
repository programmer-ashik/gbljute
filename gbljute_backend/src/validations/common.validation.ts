import { z } from "zod";
import { SUPPORTED_LOCALES, normalizeLocale } from "../constants/locales.js";

export const idSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ID");

export const languageSchema = z.preprocess((value) => {
  if (value === "" || value === undefined || value === null) {
    return undefined;
  }
  const raw = Array.isArray(value) ? value[0] : value;
  return normalizeLocale(raw);
}, z.enum(SUPPORTED_LOCALES).optional());

export const slugSchema = z
  .string()
  .min(2)
  .max(200)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug format");

export const categoryIdOrSlugSchema = z
  .string()
  .min(2)
  .max(200)
  .refine(
    (value) =>
      /^[0-9a-fA-F]{24}$/.test(value) ||
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value),
    "Invalid category ID or slug",
  );

export const paginationQuerySchema = z.object({
  page: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().positive().default(1),
  ),
  limit: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().positive().max(100).default(10),
  ),
  lang: languageSchema,
});

export const booleanQuery = z
  .union([z.literal("true"), z.literal("false"), z.boolean()])
  .optional()
  .transform((value) => {
    if (value === undefined) {
      return undefined;
    }
    return value === true || value === "true";
  });
