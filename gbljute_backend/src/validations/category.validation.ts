import { z } from "zod";
import { idSchema, languageSchema, paginationQuerySchema, categoryIdOrSlugSchema } from "./common.validation.js";

const localeBucketSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().min(10).optional(),
});

const translationSchema = z.object({
  en: z.object({
    name: z.string().min(2, "English name is required"),
    description: z.string().min(10).optional(),
  }),
  es: localeBucketSchema.optional(),
  nl: localeBucketSchema.optional(),
  de: localeBucketSchema.optional(),
  ar: localeBucketSchema.optional(),
});

const booleanQuery = z
  .union([z.literal("true"), z.literal("false"), z.boolean()])
  .optional()
  .transform((value) => {
    if (value === undefined) {
      return undefined;
    }
    return value === true || value === "true";
  });

const attributeDefinitions = z.array(z.object({
  key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/).refine(key => !["constructor", "prototype", "__proto__"].includes(key)),
  label: z.string().trim().min(1).max(80), type: z.enum(["number", "text", "select"]),
  options: z.array(z.string().min(1).max(80)).max(100).optional(),
  source: z.literal("category").default("category"), buyerVisible: z.boolean().default(false),
  required: z.boolean().default(false), filterable: z.boolean().default(false), variantDefining: z.boolean().default(true),
}).refine(f => f.type !== "select" || Boolean(f.options?.length), "Select fields require options"))
.max(50).refine(defs => new Set(defs.map(f => f.key)).size === defs.length, "Duplicate attribute key");

const idsSchema = z.array(idSchema).min(1, "At least one category ID is required");

const categoryPageLimit = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.coerce.number().int().positive().max(500).default(10),
);

export const getCategoriesQuerySchema = z.object({
  query: paginationQuerySchema.extend({
    search: z.string().optional(),
    isActive: booleanQuery,
    parentCategory: idSchema.optional(),
    parentOnly: booleanQuery,
    includeDeleted: booleanQuery,
    includeInactive: booleanQuery,
    limit: categoryPageLimit,
  }),
});

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().min(2).max(200),
    slug: z.string().min(2).max(200).optional(),
    attributeDefinitions: attributeDefinitions.optional(),
    description: z.string().max(2000).optional(),
    parentCategory: idSchema.optional().nullable(),
    icon: z.string().optional(),
    image: z.string().optional(),
    images: z.array(z.string().url()).max(12).optional(),
    translations: translationSchema,
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  }),
});

export const updateCategorySchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    name: z.string().min(2).max(200).optional(),
    slug: z.string().min(2).max(200).optional(),
    attributeDefinitions: attributeDefinitions.optional(),
    description: z.string().max(2000).optional(),
    parentCategory: idSchema.optional().nullable(),
    icon: z.string().optional(),
    image: z.string().optional(),
    images: z.array(z.string().url()).max(12).optional(),
    translations: translationSchema.optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  }),
});

export const toggleStatusSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    status: z.boolean(),
  }),
});

export const bulkToggleSchema = z.object({
  body: z.object({
    ids: idsSchema,
    status: z.boolean(),
  }),
});

export const bulkDeleteSchema = z.object({
  body: z.object({
    ids: idsSchema,
    reassignTo: idSchema.optional(),
    forceDelete: z.boolean().optional(),
  }),
});

export const bulkRestoreSchema = z.object({
  body: z.object({
    ids: idsSchema,
  }),
});

export const categoryParamsSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  query: z.object({
    lang: languageSchema,
  }).optional(),
});

export const categoryReadParamsSchema = z.object({
  params: z.object({
    id: categoryIdOrSlugSchema,
  }),
  query: z.object({
    lang: languageSchema,
  }).optional(),
});

export const deleteCategorySchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z
    .object({
      forceDelete: z.boolean().optional(),
      reassignTo: idSchema.optional(),
    })
    .optional()
    .default({}),
});

export const getDeletedCategoriesQuerySchema = z.object({
  query: paginationQuerySchema.extend({
    limit: categoryPageLimit,
  }),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>["body"];
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>["body"];
export type GetCategoriesQuery = z.infer<typeof getCategoriesQuerySchema>["query"];
export type ToggleStatusInput = z.infer<typeof toggleStatusSchema>["body"];
export type BulkToggleInput = z.infer<typeof bulkToggleSchema>["body"];
export type DeleteCategoryInput = z.infer<typeof deleteCategorySchema>["body"];
