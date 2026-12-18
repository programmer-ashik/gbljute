import { z } from "zod";
import { idSchema, paginationQuerySchema, booleanQuery } from "./common.validation.js";

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    email: z.string().email(),
    password: z.string().min(8).max(100),
    phone: z.string().min(6).max(20).optional(),
    // Trade-buyer details, reviewed by an admin before prices are shown.
    companyName: z.string().trim().min(2).max(160).optional(),
    country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Use a 2-letter country code").optional(),
    vatNumber: z.string().trim().toUpperCase().max(20).regex(/^[A-Z0-9 .-]*$/, "Letters and numbers only").optional().or(z.literal("")),
    eoriNumber: z.string().trim().toUpperCase().max(20).regex(/^[A-Z0-9]*$/, "Letters and numbers only").optional().or(z.literal("")),
  }),
});

const twoFactorCode = z.string().trim().min(6, "Enter the code").max(20);

export const twoFactorLoginSchema = z.object({
  body: z.object({ challengeToken: z.string().min(20).max(2000), code: twoFactorCode }),
});

export const twoFactorCodeSchema = z.object({
  body: z.object({ code: twoFactorCode }),
});

export const twoFactorDisableSchema = z.object({
  body: z.object({ password: z.string().min(1).max(100), code: twoFactorCode }),
});

export const buyerStatusSchema = z.object({
  params: z.object({ id: idSchema }),
  body: z.object({
    status: z.enum(["approved", "rejected"]),
    note: z.string().trim().max(1000).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(8),
  }),
});

// The refresh token may come in the body (older clients) or, preferably, from the
// httpOnly cookie; the controller rejects the request when neither is present.
export const refreshTokenSchema = z.object({
  body: z
    .object({
      refreshToken: z.string().min(1).optional(),
    })
    .default({}),
});

export const updateMeSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    phone: z.string().min(6).max(20).optional(),
    preferredLanguage: z.enum(["en", "es", "nl", "de", "ar"]).optional(),
    timezone: z.string().min(1).optional(),
    dateFormat: z.enum(["dd/mm/yyyy", "mm/dd/yyyy", "yyyy-mm-dd"]).optional(),
    currency: z.enum(["EUR", "USD", "GBP"]).optional(),
    taxId: z
      .string()
      .regex(/^[0-9A-Z]{8,9}[A-Z]$/, "Invalid NIF/NIE")
      .optional(),
  }),
});

export const userParamsSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
});

export const getUsersQuerySchema = z.object({
  query: paginationQuerySchema.extend({
    search: z.string().trim().optional(),
    role: z.enum(["customer", "admin", "vendor", "super_admin"]).optional(),
    isActive: booleanQuery,
    buyerStatus: z.enum(["pending", "approved", "rejected"]).optional(),
    /** true: staff accounts only (admin, super admin, vendor). */
    staff: booleanQuery,
  }),
});

/** Staff passwords: long enough to resist guessing; checked again on the server. */
const staffPassword = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(100)
  .refine((value) => /[A-Za-z]/.test(value) && /[^A-Za-z]/.test(value), "Mix letters with numbers or symbols");

export const inviteStaffSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email(),
    staffRoleId: idSchema,
  }),
});

export const inviteTokenQuerySchema = z.object({
  query: z.object({ token: z.string().min(20).max(2000) }),
});

export const acceptInviteSchema = z.object({
  body: z.object({ token: z.string().min(20).max(2000), password: staffPassword }),
});

export const updateUserSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    phone: z.string().min(6).max(20).optional(),
    isActive: z.boolean().optional(),
    role: z.enum(["customer", "admin", "vendor", "super_admin"]).optional(),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>["body"];
export type LoginInput = z.infer<typeof loginSchema>["body"];
export type UpdateMeInput = z.infer<typeof updateMeSchema>["body"];
