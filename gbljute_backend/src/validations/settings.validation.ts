import { z } from "zod";
import { booleanQuery, idSchema } from "./common.validation.js";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

const dimsSchema = z.object({
  length: z.number().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
});

export const updateFxRatesSchema = z.object({
  body: z.object({
    usdtToEur: z.number().positive().max(100).optional(),
    usdPerEur: z.number().positive().max(100).optional(),
    gbpPerEur: z.number().positive().max(100).optional(),
    usdtWalletAddress: z.string().max(200).optional(),
  }),
});

const printOptionLabel = z.object({
  en: z.string().trim().min(1).max(80),
  es: z.string().trim().max(80).optional().default(""),
  nl: z.string().trim().max(80).optional().default(""),
  de: z.string().trim().max(80).optional().default(""),
  ar: z.string().trim().max(80).optional().default(""),
});

export const updatePrintOptionsSchema = z.object({
  body: z.object({
    printOptions: z
      .array(
        z.object({
          key: z
            .string()
            .trim()
            .min(1)
            .max(40)
            .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and dashes")
            .refine((key) => key !== "other", "\"other\" is reserved for the buyer's own text"),
          label: printOptionLabel,
          extraPrice: z.number().min(0).max(100000).nullable().optional().default(null),
          active: z.boolean().optional().default(true),
        }),
      )
      .max(40)
      .refine((list) => new Set(list.map((item) => item.key)).size === list.length, "Each option needs its own key"),
  }),
});

export const updateImportCostModeSchema = z.object({
  body: z.object({ importCostMode: z.enum(["buyer", "admin-rates"]) }),
});

export const updatePricingSchema = z.object({
  body: z.object({
    visibility: z.enum(["approved", "public"]),
  }),
});

export const updateBusinessModeSchema = z.object({
  body: z.object({
    b2b: z.boolean(),
    b2c: z.boolean(),
  }).refine((value) => value.b2b || value.b2c, {
    message: "At least one of B2B or B2C must be enabled",
  }),
});

export const updateContainerSettingsSchema = z.object({
  body: z.object({
    twentyFoot: dimsSchema.optional(),
    fortyFoot: dimsSchema.optional(),
    fortyHighCube: dimsSchema.optional(),
    freeSpacePct: z.number().min(0).max(90).optional(),
    payloadKg: z
      .object({
        twentyFoot: z.number().positive().max(40000),
        fortyFoot: z.number().positive().max(40000),
        fortyHighCube: z.number().positive().max(40000),
      })
      .optional(),
  }),
});

export const updateQuotationSettingsSchema = z.object({
  body: z.object({
    prefix: z.string().min(1).max(12).optional(),
    autoGenerate: z.boolean().optional(),
    validDays: z.number().int().min(1).max(365).optional(),
  }),
});

export const updateImportLiteSchema = z.object({
  body: z.object({
    defaultShippingMethod: z.enum(["sea", "air", "rail"]).optional(),
    defaultContainer: z.enum(["twentyFoot", "fortyFoot"]).optional(),
    currency: z.enum(["USD", "EUR"]).optional(),
  }),
});

export const updateEmailConfigSchema = z.object({
  body: z.object({
    quotationSubject: z.string().min(3).max(200).optional(),
    quotationTemplate: z.string().max(8000).optional(),
    adminEmail: z.string().email().optional().or(z.literal("")),
  }),
});

export const updateQuotationPdfTemplateSchema = z.object({
  body: z.object({
    companyName: z.string().min(1).max(160).optional(),
    logoUrl: z.string().max(800).optional().or(z.literal("")),
    address: z.string().max(600).optional(),
    phone: z.string().max(60).optional(),
    email: z.string().email().optional().or(z.literal("")),
    website: z.string().max(200).optional(),
    taxId: z.string().max(80).optional(),
    documentTitle: z.string().min(1).max(80).optional(),
    incoterms: z.string().max(80).optional(),
    currencyNote: z.string().max(160).optional(),
    paymentTerms: z.string().max(400).optional(),
    leadTime: z.string().max(200).optional(),
    bankName: z.string().max(160).optional(),
    bankAccount: z.string().max(80).optional(),
    bankSwift: z.string().max(40).optional(),
    bankIban: z.string().max(80).optional(),
    showBankDetails: z.boolean().optional(),
    terms: z.string().max(4000).optional(),
    footerNote: z.string().max(400).optional(),
    preparedBy: z.string().max(120).optional(),
    accentColor: z.string().max(20).optional(),
  }),
});

export const nextItemCodeQuerySchema = z.object({
  query: z.object({
    category: objectId.optional(),
  }),
});

export const settingsIdSchema = z.object({
  params: z.object({ id: idSchema }).optional(),
});

export { booleanQuery };

export const updateCataloguePdfTemplateSchema = z.object({
  body: z.object({
    coverTitle: z.string().trim().min(1).max(100).optional(),
    coverSubtitle: z.string().trim().max(180).optional(),
    introduction: z.string().trim().max(1200).optional(),
    serviceTitle: z.string().trim().max(100).optional(),
    serviceText: z.string().trim().max(1600).optional(),
    backTitle: z.string().trim().min(1).max(100).optional(),
    backText: z.string().trim().max(1200).optional(),
    backContactLine: z.string().trim().max(180).optional(),
    backLinkLabel: z.string().trim().min(1).max(80).optional(),
    selectedCategories: z.array(z.enum(["bags", "tote-bags", "rugs", "seagrass-home-decor", "jute-home-decor"])).min(1).max(5).optional(),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  }).strict(),
});
