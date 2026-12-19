import { z } from "zod";
import { idSchema } from "./common.validation.js";
import { PORT_CHARGE_BASES } from "../models/port.model.js";

const label = z.object({
  en: z.string().trim().min(1).max(120),
  es: z.string().trim().max(120).optional().default(""),
  nl: z.string().trim().max(120).optional().default(""),
  de: z.string().trim().max(120).optional().default(""),
  ar: z.string().trim().max(120).optional().default(""),
});
const optionalLabel = z.object({
  en: z.string().trim().max(300).optional().default(""),
  es: z.string().trim().max(300).optional().default(""),
  nl: z.string().trim().max(300).optional().default(""),
  de: z.string().trim().max(300).optional().default(""),
  ar: z.string().trim().max(300).optional().default(""),
});

const portBody = z.object({
  name: z.string().trim().min(2).max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}[A-Z0-9]{3}$/, "Use a 5-character UN/LOCODE, for example BDCGP")
    .optional()
    .or(z.literal("")),
  city: z.string().trim().max(120).optional(),
  country: z.string().trim().min(2).max(80),
  currency: z.enum(["EUR", "USD"]).optional(),
  charges: z
    .array(z.object({ label, basis: z.enum(PORT_CHARGE_BASES), amount: z.number().min(0).max(1_000_000) }))
    .max(30)
    .optional(),
  note: optionalLabel.optional(),
  active: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
});

export const createPortSchema = z.object({ body: portBody });
export const updatePortSchema = z.object({ params: z.object({ id: idSchema }), body: portBody.partial() });
export const portIdSchema = z.object({ params: z.object({ id: idSchema }) });
