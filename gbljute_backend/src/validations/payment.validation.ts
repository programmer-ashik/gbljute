import { z } from "zod";

export const createPaymentIntentSchema = z.object({
  body: z.object({
    currency: z.enum(["EUR", "USD", "GBP", "USDT"]).default("EUR"),
  }),
});
