import { z } from "zod";
import { idSchema } from "./common.validation.js";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

const designFileSchema = z.object({
  url: z.string().url(),
  kind: z.enum(["svg", "png", "ai", "pdf"]),
  name: z.string().max(200).optional(),
});

const templateBody = z.object({
  name: z.string().min(2).max(160),
  description: z.string().max(4000).optional().default(""),
  category: z.string().max(80).optional().default(""),
  previewImage: z.string().url().optional().or(z.literal("")),
  designFiles: z.array(designFileSchema).optional().default([]),
  colors: z.array(z.string().min(1).max(40)).optional().default([]),
  positions: z
    .array(z.enum(["front", "back", "side", "handle"]))
    .optional()
    .default(["front"]),
  isActive: z.boolean().optional().default(true),
});

export const listTemplatesQuerySchema = z.object({
  query: z.object({
    category: z.string().optional(),
    isActive: z.enum(["true", "false"]).optional(),
    includeInactive: z.enum(["true", "false"]).optional(),
  }),
});

export const createTemplateSchema = z.object({
  body: templateBody,
});

export const updateTemplateSchema = z.object({
  params: z.object({ id: idSchema }),
  body: templateBody.partial(),
});

export const templateIdParamsSchema = z.object({
  params: z.object({ id: objectId }),
});
