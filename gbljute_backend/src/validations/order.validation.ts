import { z } from "zod";
import { idSchema, paginationQuerySchema } from "./common.validation.js";

export const createOrderSchema = z.object({
  body: z.object({
    shippingCost: z.number().min(0).optional(),
    paymentMethod: z
      .enum(["card", "paypal", "cod", "klarna", "ideal", "bancontact", "usdt"])
      .optional(),
    vatId: z
      .string()
      .trim()
      .regex(/^[A-Z]{2}[A-Z0-9]{8,12}$/i, "Invalid EU VAT ID")
      .optional(),
    currency: z.enum(["EUR", "USD", "GBP", "USDT"]).optional(),
    shippingAddress: z.object({
      fullName: z.string().min(2),
      phone: z.string().min(6),
      street: z.string().min(2),
      city: z.string().min(2),
      state: z.string().optional(),
      postalCode: z.string().min(2),
      country: z.string().min(2),
    }),
  }),
});

export const orderParamsSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
});

export const getOrdersQuerySchema = z.object({
  query: paginationQuerySchema,
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>["body"];
