import { z } from "zod";
import { idSchema } from "./common.validation.js";

export const addCartItemSchema = z.object({
  body: z.object({
    productId: idSchema,
    quantity: z.number().int().positive(),
    variant: z.object({
      sku: z.string().min(1),
      size: z.enum(["S", "M", "L", "XL", "ONE"]),
      color: z.string().min(1),
      weight: z.number().positive().optional(),
      customization: z.enum(["blank", "branded"]).optional(),
      customizationSides: z.array(z.string().min(1)).optional(),
    }),
  }),
});

export const updateCartItemSchema = z.object({
  params: z.object({
    sku: z.string().min(1),
  }),
  body: z.object({
    quantity: z.number().int().min(0),
  }),
});

export const cartItemParamsSchema = z.object({
  params: z.object({
    sku: z.string().min(1),
  }),
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>["body"];
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>["body"];
