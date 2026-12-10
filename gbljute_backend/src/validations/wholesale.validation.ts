import { z } from "zod";

export const wholesaleInquirySchema = z.object({
  body: z.object({
    company: z.string().min(2).max(120),
    contactName: z.string().min(2).max(100),
    email: z.string().email(),
    phone: z.string().min(6).max(30).optional(),
    country: z.string().min(2).max(80),
    vatId: z
      .string()
      .trim()
      .regex(/^[A-Z]{2}[A-Z0-9]{8,12}$/i, "Invalid EU VAT ID")
      .optional(),
    estimatedVolume: z.string().max(80).optional(),
    message: z.string().min(20).max(4000),
  }),
});

export type WholesaleInquiryInput = z.infer<typeof wholesaleInquirySchema>["body"];
