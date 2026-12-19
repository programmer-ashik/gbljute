import { z } from "zod";
import { LEGACY_STATUSES, QUOTATION_STATUSES } from "../utils/quotation-workflow.js";
import { idSchema } from "./common.validation.js";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");
/** New status names plus the ones used before Phase 6 (renamed on the way in). */
const statusSchema = z.enum([...QUOTATION_STATUSES, ...(LEGACY_STATUSES as [string, ...string[]])]);
const unitType = z.enum(["piece", "set", "dozen"]);

const clientSchema = z.object({
  name: z.string().min(2).max(160),
  email: z.string().email(),
  phone: z.string().max(40).optional(),
  company: z.string().max(160).optional(),
  address: z.string().max(400).optional(),
  taxId: z.string().max(40).optional(),
});

const uploadedFile = z.object({ url: z.string().url().max(500), name: z.string().max(200).optional() });
const choice = z.object({ key: z.string().max(40).optional(), other: z.string().max(400).optional() });

/** A buyer's customization for one line. The server checks it against the product. */
export const customSpecSchema = z
  .object({
    size: z
      .object({
        length: z.number().positive().max(1000).optional(),
        width: z.number().positive().max(1000).optional(),
        height: z.number().positive().max(1000).optional(),
        note: z.string().max(400).optional(),
      })
      .optional(),
    colour: choice.optional(),
    material: choice.optional(),
    parts: z
      .array(z.object({ part: z.string().min(1).max(40), choice: z.string().max(40).optional(), other: z.string().max(400).optional() }))
      .max(10)
      .optional(),
    print: z
      .object({
        method: z.string().min(1).max(40),
        other: z.string().max(400).optional(),
        sides: z.array(z.string().max(40)).max(10).optional(),
        logo: uploadedFile.optional(),
        mockupUrl: z.string().url().max(500).optional(),
      })
      .optional(),
    template: z.object({ id: objectId, previewUrl: z.string().url().max(500).optional() }).optional(),
    attachments: z.array(uploadedFile).max(5).optional(),
    requirement: z.string().max(4000).optional(),
    proposalPrice: z.number().min(0).max(1_000_000).optional(),
  })
  .strip();

const quotationItemSchema = z.object({
  lineId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  product: objectId,
  quantity: z.number().int().min(1),
  unitType: unitType.optional().default("piece"),
  unitPrice: z.number().min(0).optional(),
  notes: z.string().max(500).optional(),
  /** The product configuration this line is for; priced from the product's own variant. */
  variant: z
    .object({
      sku: z.string().max(80).optional(),
      size: z.string().max(20).optional(),
      color: z.string().max(80).optional(),
      weight: z.number().positive().max(10000).optional(),
      customization: z.enum(["blank", "branded"]).optional(),
      customizationSides: z.array(z.string().max(40)).max(10).optional(),
    })
    .optional(),
  customDesign: z
    .object({
      template: objectId.optional(),
      previewUrl: z.string().url().optional().or(z.literal("")),
      colors: z.array(z.string()).optional(),
      position: z.string().max(40).optional(),
    })
    .optional(),
  customSpec: customSpecSchema.optional(),
  /** One of the carton options the product offers; the default carton when left out. */
  cartonKey: z.string().regex(/^[a-z0-9-]{1,40}$/).optional(),
});

const containerPlanSchema = z.object({
  type: z.enum(["lcl", "twentyFoot", "fortyFoot", "fortyHighCube"]),
  count: z.number().int().min(1).max(50),
});

export const listQuotationsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    status: statusSchema.optional(),
    search: z.string().optional(),
  }),
});

export const createQuotationSchema = z.object({
  body: z.object({
    client: clientSchema,
    items: z.array(quotationItemSchema).min(1),
    notes: z.string().max(4000).optional(),
    designFiles: z
      .array(
        z.object({
          url: z.string().url(),
          name: z.string().max(200).optional(),
        }),
      )
      .optional()
      .default([]),
    status: z.enum(["draft", "new", "pending"]).optional(),
    language: z.enum(["en", "es", "nl", "de", "ar"]).optional(),
    shippingMethod: z.enum(["sea", "air", "rail"]).optional(),
    containerType: z.enum(["twentyFoot", "fortyFoot"]).optional(),
    currency: z.enum(["USD", "EUR"]).optional(),
    loadingPort: objectId.optional(),
    containerPlan: containerPlanSchema.optional(),
  }),
});

export const updateQuotationSchema = z.object({
  params: z.object({ id: idSchema }),
  body: z.object({
    client: clientSchema.partial().optional(),
    items: z.array(quotationItemSchema).min(1).optional(),
    notes: z.string().max(4000).optional(),
    validUntil: z.coerce.date().optional().nullable(),
    loadingPort: objectId.nullable().optional(),
    containerPlan: containerPlanSchema.nullable().optional(),
  }),
});

export const updateQuotationStatusSchema = z.object({
  params: z.object({ id: idSchema }),
  body: z.object({
    status: statusSchema,
    note: z.string().trim().max(1000).optional(),
  }),
});

export const setLinePriceSchema = z.object({
  params: z.object({ id: idSchema, index: z.coerce.number().int().min(0).max(500) }),
  body: z.object({
    unitPrice: z.number().min(0).max(1_000_000),
    /** The line the admin was looking at; refused if the lines changed in the meantime. */
    lineId: z.string().max(64).optional(),
  }),
});

export const quotationIdParamsSchema = z.object({
  params: z.object({ id: idSchema }),
});

export const sendQuotationSchema = z.object({
  params: z.object({ id: idSchema }),
  body: z.object({
    message: z.string().max(4000).optional(),
  }),
});

/* ------------------------------------------------------------- Phase 6 */

const lineId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const money = z.number().min(0).max(1_000_000);
const uploaded = z.object({ url: z.string().url().max(500), name: z.string().trim().max(200).optional() });
const idParams = z.object({ id: objectId });
const text = (max: number) => z.string().trim().max(max);

export const sendQuoteSchema = z.object({
  params: idParams,
  body: z.object({
    lines: z
      .array(z.object({ lineId, unitPrice: money.optional(), quantity: z.number().int().min(1).max(10_000_000).optional() }))
      .max(500)
      .optional(),
    validUntil: z.coerce.date().optional().nullable(),
    terms: z
      .object({ payment: text(500).optional(), leadTime: text(200).optional(), other: text(1000).optional() })
      .optional(),
    note: text(2000).optional(),
    message: text(4000).optional(),
  }),
});

export const counterSchema = z.object({
  params: idParams,
  body: z.object({
    lines: z
      .array(z.object({ lineId, quantity: z.number().int().min(1).max(10_000_000).optional(), targetPrice: money.nullable().optional() }))
      .max(500),
    note: text(2000).optional(),
  }),
});

export const acceptSchema = z.object({
  params: idParams,
  body: z.object({ version: z.number().int().min(1) }),
});

export const declineSchema = z.object({
  params: idParams,
  body: z.object({ reason: text(1000).optional() }),
});

export const postMessageSchema = z.object({
  params: idParams,
  body: z.object({ body: text(4000).optional(), attachments: z.array(uploaded).max(5).optional() }),
});

export const addProofSchema = z.object({
  params: idParams,
  body: z.object({ lineId, file: uploaded, note: text(1000).optional() }),
});

export const decideProofSchema = z.object({
  params: z.object({ id: objectId, proofId: objectId }),
  body: z.object({ decision: z.enum(["approve", "changes"]), note: text(2000).optional() }),
});

export const requestSampleSchema = z.object({
  params: idParams,
  body: z.object({
    lines: z.array(z.object({ lineId, quantity: z.number().int().min(1).max(10_000) })).min(1).max(50),
    note: text(2000).optional(),
  }),
});

export const sampleActionSchema = z.object({
  params: z.object({ id: objectId, sampleId: objectId }),
  body: z.object({
    action: z.enum(["quote", "confirm", "send", "feedback", "cancel"]),
    charge: money.nullable().optional(),
    courierCost: money.nullable().optional(),
    free: z.boolean().optional(),
    carrier: text(100).optional(),
    trackingNumber: text(100).optional(),
    feedback: text(2000).optional(),
    approved: z.boolean().optional(),
    reason: text(1000).optional(),
  }),
});
