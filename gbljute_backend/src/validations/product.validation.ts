import { CUSTOMIZATION_MODULES, CUSTOMIZATION_PRESETS } from "../constants/customization.js";
import { z } from "zod";
import { idSchema, languageSchema, booleanQuery } from "./common.validation.js";
import { SUPPORTED_LOCALES } from "../constants/locales.js";

const localeString = z.string().optional().default("");

const localeMapSchema = z.object({
  en: localeString,
  es: localeString,
  nl: localeString,
  de: localeString,
  ar: localeString,
});

const optionalLocalizedTextSchema = z.object({
  en: z.string().optional().default(""),
  es: z.string().optional().default(""),
  nl: z.string().optional().default(""),
  de: z.string().optional().default(""),
  ar: z.string().optional().default(""),
});

const productImageSchema = z.union([
  z.string().url("Invalid image URL"),
  z.object({
    url: z.string().url("Invalid image URL"),
    altText: optionalLocalizedTextSchema.optional(),
    color: z.string().max(80).optional(),
  }),
]);

const productSeoSchema = z.object({
  metaTitle: optionalLocalizedTextSchema.optional(),
  metaDescription: optionalLocalizedTextSchema.optional(),
  keywords: z.array(z.string().min(1)).optional(),
  canonicalUrl: z.string().url().optional().or(z.literal("")),
});


const setPieceSchema = z.object({
  name: z.enum(["large", "medium", "small", "extraSmall", "piece", "custom"]),
  label: z.string().trim().max(60).optional(),
  quantity: z.number().int().min(1).max(100),
  widthCm: z.number().min(0).max(1000).optional(),
  heightCm: z.number().min(0).max(1000).optional(),
  depthCm: z.number().min(0).max(1000).optional(),
  weightKg: z.number().min(0).max(1000).optional(),
});

/** Contents of one set: at least 2 pieces in total, at most 100. */
const setContentsSchema = z
  .object({
    nested: z.boolean().default(false),
    pieces: z.array(setPieceSchema).min(1).max(20),
  })
  .superRefine((value, ctx) => {
    const total = value.pieces.reduce((sum, piece) => sum + piece.quantity, 0);
    if (total < 2 || total > 100) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "A set holds 2 to 100 pieces", path: ["pieces"] });
    }
    value.pieces.forEach((piece, index) => {
      if (piece.name === "custom" && !piece.label?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Give the piece a name", path: ["pieces", index, "label"] });
      }
    });
  });

export const getProductsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
    category: z.string().optional(),
    subcategory: z.string().optional(),
    search: z.string().optional(),
    itemCode: z.string().optional(),
    minPrice: z.coerce.number().positive().optional(),
    maxPrice: z.coerce.number().positive().optional(),
    discountActive: booleanQuery,
    isActive: booleanQuery,
    includeInactive: booleanQuery,
    isCustomizable: booleanQuery,
    isB2B: booleanQuery,
    isB2C: booleanQuery,
    lang: languageSchema,
  }),
});

export const searchProductsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
    category: z.string().optional(),
    subcategory: z.string().optional(),
    search: z.string().min(1),
    itemCode: z.string().optional(),
    minPrice: z.coerce.number().positive().optional(),
    maxPrice: z.coerce.number().positive().optional(),
    discountActive: booleanQuery,
    isActive: booleanQuery,
    includeInactive: booleanQuery,
    isCustomizable: booleanQuery,
    isB2B: booleanQuery,
    isB2C: booleanQuery,
    lang: languageSchema,
  }),
});

const volumeTierSchema = z.object({
  minQty: z.number().int().min(1),
  maxQty: z.number().int().min(1).nullable().optional(),
  discountPct: z.number().min(0).max(100).optional().default(0),
  unitPrice: z.number().min(0).nullable().optional(),
});

const customizationSideSchema = z.object({
  key: z.string().min(1).max(40),
  label: optionalLocalizedTextSchema.optional(),
  extraPrice: z.number().min(0),
});

const customizationChoiceSchema = z.object({
  key: z.string().trim().min(1).max(40),
  label: optionalLocalizedTextSchema.optional(),
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().or(z.literal("")),
  extraPrice: z.number().min(0).nullable().optional(),
});

const productVariantSchema = z.object({
  itemCode: z.string().regex(/^[A-Z]{4}-[0-9]{3}(?:-[A-Z]{2})?$/).optional(),
  slug: z.string().max(200).optional(),
  size: z.enum(["S", "M", "L", "XL", "ONE"]),
  sizeName: optionalLocalizedTextSchema.optional(),
  color: z.string().min(1),
  colorName: optionalLocalizedTextSchema.optional(),
  colorHex: z.string().max(16).optional(),
  weight: z.number().positive().optional(),
  widthCm: z.number().positive().optional(),
  heightCm: z.number().positive().optional(),
  depthCm: z.number().positive().optional(),
  dimensions: z.string().max(40).optional(),
  title: optionalLocalizedTextSchema.optional(),
  description: optionalLocalizedTextSchema.optional(),
  specifications: optionalLocalizedTextSchema.optional(),
  manufacturer: optionalLocalizedTextSchema.optional(),
  materials: optionalLocalizedTextSchema.optional(),
  stock: z.number().int().min(0),
  price: z.number().positive(),
  sku: z.string().min(1).max(50),
  images: z.array(productImageSchema).optional(),
  isPrimary: z.boolean().optional(),
  attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});

const productBodyObject = z.object({
  lifecycle: z.enum(["draft", "published", "archived"]).optional(),
  name: z.string().min(2, "Name must be at least 2 characters").max(200),
  slug: z.string().min(2).max(200).optional(),
  description: z.string().min(10).max(5000).optional(),
  sku: z.string().min(1).max(50).optional(),
  category: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID"),
  subcategory: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid subcategory ID")
    .optional()
    .nullable(),
  secondaryCategoryIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).max(20).optional(),
  categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  subCategoryId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional().nullable(),
  basePrice: z.number().positive("Price must be positive"),
  discountPrice: z.number().positive().optional().nullable(),
  stock: z.number().int().min(0).optional(),
  variants: z.array(productVariantSchema).optional(),
  images: z.array(productImageSchema).min(1),
  colorGalleries: z
    .array(
      z.object({
        color: z.string().min(1),
        images: z.array(productImageSchema),
      }),
    )
    .optional(),
  volumeTiers: z.array(volumeTierSchema).optional(),
  boxPricing: z
    .object({
      unitsPerBox: z.number().int().positive(),
      extraDiscountPct: z.number().min(0).max(100),
    })
    .optional(),
  customization: z
    .object({
      enabled: z.boolean().optional(),
      moq: z.number().int().min(1).optional(),
      brandedSurcharge: z.number().min(0).optional(),
      sides: z.array(customizationSideSchema).optional(),
      preset: z.enum(CUSTOMIZATION_PRESETS).optional(),
      modules: z.array(z.enum(CUSTOMIZATION_MODULES)).max(CUSTOMIZATION_MODULES.length).optional(),
      colours: z.array(customizationChoiceSchema).max(60).optional(),
      materials: z.array(customizationChoiceSchema).max(40).optional(),
      parts: z
        .array(
          z.object({
            key: z.string().trim().min(1).max(40),
            label: optionalLocalizedTextSchema.optional(),
            choices: z.array(customizationChoiceSchema).max(30),
          }),
        )
        .max(10)
        .optional(),
      printOptionKeys: z.array(z.string().trim().min(1).max(40)).max(40).optional(),
      sizeLimits: z
        .object({
          minCm: z.number().min(0).max(1000).nullable().optional(),
          maxCm: z.number().min(0).max(1000).nullable().optional(),
        })
        .refine((v) => v.minCm == null || v.maxCm == null || v.minCm <= v.maxCm, "Minimum size is larger than the maximum")
        .optional(),
      estimateEnabled: z.boolean().optional(),
    })
    .optional(),
  translations: z
    .object({
      title: localeMapSchema.partial().optional(),
      description: localeMapSchema.partial().optional(),
      seoTitle: localeMapSchema.partial().optional(),
      en: z
        .object({
          name: z.string().min(2),
          description: z.string().min(10).optional(),
          specifications: z.string().max(5000).optional(),
          manufacturer: z.string().max(200).optional(),
          materials: z.string().max(5000).optional(),
        })
        .optional(),
      es: z
        .object({
          name: z.string().min(2),
          description: z.string().min(10).optional(),
          specifications: z.string().max(5000).optional(),
          manufacturer: z.string().max(200).optional(),
          materials: z.string().max(5000).optional(),
        })
        .optional(),
      nl: z
        .object({
          name: z.string().min(2).optional(),
          description: z.string().optional(),
          specifications: z.string().max(5000).optional(),
          manufacturer: z.string().max(200).optional(),
          materials: z.string().max(5000).optional(),
        })
        .optional(),
      de: z
        .object({
          name: z.string().min(2).optional(),
          description: z.string().optional(),
          specifications: z.string().max(5000).optional(),
          manufacturer: z.string().max(200).optional(),
          materials: z.string().max(5000).optional(),
        })
        .optional(),
      ar: z
        .object({
          name: z.string().min(2).optional(),
          description: z.string().optional(),
          specifications: z.string().max(5000).optional(),
          manufacturer: z.string().max(200).optional(),
          materials: z.string().max(5000).optional(),
        })
        .optional(),
    })
    .optional(),
  title: optionalLocalizedTextSchema.optional(),
  sourceLanguage: z.enum(SUPPORTED_LOCALES).optional(),
  seo: productSeoSchema.optional(),
  specifications: optionalLocalizedTextSchema.optional(),
  manufacturer: optionalLocalizedTextSchema.optional(),
  materials: optionalLocalizedTextSchema.optional(),
  gsm: z.number().min(0).max(5000).optional(),
  /** null = work it out from the category. */
  shape: z.enum(["round", "box", "bag", "flat"]).nullable().optional(),
  leadTimeDays: z.number().int().min(0).max(365).optional(),
  packagingNotes: optionalLocalizedTextSchema.optional(),
  careInstructions: optionalLocalizedTextSchema.optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  itemCode: z.string().min(3).max(40).optional(),
  isCustomizable: z.boolean().optional(),
  customizationTemplate: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/)
    .optional()
    .nullable(),
  unitType: z.enum(["piece", "set", "dozen"]).optional(),
  setContents: setContentsSchema.nullable().optional(),
  cbmPerUnit: z.number().min(0).optional(),
  dimensions: z.string().max(80).optional(),
  widthCm: z.number().min(0).optional(),
  heightCm: z.number().min(0).optional(),
  depthCm: z.number().min(0).optional(),
  weight: z.number().min(0).optional(),
  primaryMeasure: z.enum(["size", "weight"]).optional(),
  boxSize: z
    .object({
      length: z.number().min(0),
      width: z.number().min(0),
      height: z.number().min(0),
    })
    .optional(),
  unitsPerBox: z.number().int().min(1).optional(),
  cartonOptions: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(40).regex(/^[a-z0-9-]+$/),
        label: optionalLocalizedTextSchema.optional(),
        lengthCm: z.number().positive().max(500),
        widthCm: z.number().positive().max(500),
        heightCm: z.number().positive().max(500),
        pcsPerCarton: z.number().int().min(1).max(100_000),
        grossWeightKg: z.number().min(0).max(2000).nullable().optional(),
        isDefault: z.boolean().optional(),
      }),
    )
    .max(10)
    .refine((list) => new Set(list.map((item) => item.key)).size === list.length, "Each carton needs its own key")
    .optional(),
  isB2B: z.boolean().optional(),
  isB2C: z.boolean().optional(),
  minimumOrderQty: z.number().int().min(1).optional(),
  hsCode: z.string().min(4).max(12).optional(),
  countryOfOrigin: z.string().min(2).max(80).optional(),
  variantFieldDefs: z
    .array(
      z.object({
        key: z.string().min(1).max(40),
        label: z.string().min(1).max(80),
        type: z.enum(["text", "number", "textarea", "select"]),
        placeholder: z.string().max(120).optional(),
        options: z.array(z.string().min(1).max(80)).optional(),
        source: z.enum(["category", "custom"]).optional(),
      }),
    )
    .optional(),
  variantAttributes: z.record(z.string(), z.string()).optional(),
});

export const createProductSchema = z.object({
  body: productBodyObject.superRefine((value, ctx) => {
    if (
      value.discountPrice !== undefined &&
      value.discountPrice !== null &&
      value.discountPrice >= value.basePrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Discount price must be lower than the base price",
        path: ["discountPrice"],
      });
    }
  }),
});

export const updateProductSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: productBodyObject.partial(),
});

export const productSlugParamsSchema = z.object({
  params: z.object({
    slug: z.string().min(1).max(220),
  }),
  query: z.object({
    lang: languageSchema,
  }),
});

export const productParamsSchema = z.object({
  params: z.object({
    id: z.string().min(1).max(220),
  }),
  query: z.object({
    lang: languageSchema,
  }),
});

export const productIdParamsSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  query: z.object({
    lang: languageSchema,
  }),
});

export const catalogListQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
    lang: languageSchema,
  }),
});

export const relatedProductsSchema = z.object({
  params: z.object({
    id: z.string().min(1).max(220),
  }),
  query: z.object({
    lang: languageSchema,
    limit: z.coerce.number().int().positive().max(24).optional(),
  }),
});

export const productByPathQuerySchema = z.object({
  query: z.object({
    path: z.string().min(1),
    lang: languageSchema,
  }),
});

export const toggleNewArrivalSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    isNewArrival: z.boolean().optional(),
  }),
});

export const bulkToggleNewArrivalSchema = z.object({
  body: z.object({
    ids: z.array(idSchema).min(1),
    isNewArrival: z.boolean(),
  }),
});

const discountBodySchema = z.object({
  type: z.enum(["percentage", "flat", "none"]),
  value: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export const productDiscountSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: discountBodySchema,
});

export const bulkDiscountSchema = z.object({
  body: discountBodySchema.extend({
    ids: z.array(idSchema).min(1),
  }),
});

export type CreateProductInput = z.infer<typeof createProductSchema>["body"];
export type UpdateProductInput = z.infer<typeof updateProductSchema>["body"];
export type GetProductsQuery = z.infer<typeof getProductsQuerySchema>["query"];
