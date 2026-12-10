import { z } from "zod";

const dims = z.object({
  length: z.number().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
  cbm: z.number().min(0).optional(),
});

export const updateImportCostSchema = z.object({
  body: z.object({
    containerTypes: z
      .object({
        twentyFoot: dims,
        fortyFoot: dims,
      })
      .optional(),
    freeSpacePercentage: z.number().min(0).max(90).optional(),
    defaultCurrency: z.enum(["USD", "EUR"]).optional(),
    vatRate: z.number().min(0).max(100).optional(),
    customsDutyRates: z
      .array(
        z.object({
          hsCode: z.string().min(4).max(12),
          dutyPercentage: z.number().min(0).max(100),
          description: z.string().max(300).optional(),
        }),
      )
      .optional(),
    insurancePercentage: z.number().min(0).optional(),
    handlingFee: z.number().min(0).optional(),
    documentationFee: z.number().min(0).optional(),
    agentCommission: z.number().min(0).optional(),
    seaFreightTwenty: z.number().min(0).optional(),
    seaFreightForty: z.number().min(0).optional(),
    airFreightPerCbm: z.number().min(0).optional(),
    railFreightPerCbm: z.number().min(0).optional(),
  }),
});

export const upsertDutySchema = z.object({
  body: z.object({
    hsCode: z.string().min(4).max(12),
    dutyPercentage: z.number().min(0).max(100),
    description: z.string().max(300).optional(),
  }),
});

export const hsCodeParamsSchema = z.object({
  params: z.object({
    hsCode: z.string().min(4).max(12),
  }),
});

export const calculateImportSchema = z.object({
  body: z.object({
    fobPrice: z.number().min(0),
    quantity: z.number().int().min(1),
    cbm: z.number().min(0),
    shippingMethod: z.enum(["sea", "air", "rail"]).optional(),
    containerType: z.enum(["twentyFoot", "fortyFoot"]).optional(),
    hsCode: z.string().min(4).max(12).optional(),
    currency: z.enum(["USD", "EUR"]).optional(),
    cbmPerBox: z.number().min(0).optional(),
  }),
});

export const calculateContainerSchema = z.object({
  body: z.object({
    totalCBM: z.number().min(0),
    containerType: z.enum(["twentyFoot", "fortyFoot"]).optional(),
    cbmPerBox: z.number().min(0).optional(),
  }),
});

export const hsSearchQuerySchema = z.object({
  query: z.object({
    search: z.string().optional(),
  }),
});
