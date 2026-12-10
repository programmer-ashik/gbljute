import { z } from "zod";
import { idSchema, paginationQuerySchema } from "./common.validation.js";

export const adminUserRoleSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    role: z.enum(["customer", "admin", "vendor", "super_admin"]),
  }),
});

export const adminOrderStatusSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    status: z.enum([
      "pending",
      "paid",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ]),
  }),
});

export const adminPaymentStatusSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    paymentStatus: z.enum(["pending", "paid", "failed", "refunded"]),
  }),
});

export const adjustStockSchema = z.object({
  body: z.object({
    productId: idSchema,
    sku: z.string().min(1),
    quantity: z.number().int(),
    type: z.enum(["in", "out", "adjustment", "sale", "return"]),
    reason: z.string().optional(),
  }),
});

export const stockHistoryParamsSchema = z.object({
  params: z.object({
    productId: idSchema,
  }),
  query: paginationQuerySchema,
});

export const abandonedCartQuerySchema = z.object({
  query: z.object({
    hours: z.coerce.number().int().positive().default(6),
  }),
});

const orderStatusEnum = z.enum([
  "pending",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
]);

const shippingAddressBody = z.object({
  fullName: z.string().min(2),
  phone: z.string().min(6),
  street: z.string().min(2),
  city: z.string().min(2),
  state: z.string().optional(),
  postalCode: z.string().min(2),
  country: z.string().min(2),
});

export const adminOrdersQuerySchema = z.object({
  query: paginationQuerySchema.extend({
    search: z.string().trim().optional(),
    status: orderStatusEnum.optional(),
    paymentStatus: z.enum(["pending", "paid", "failed", "refunded"]).optional(),
    paymentMethod: z.enum(["card", "paypal", "cod"]).optional(),
    country: z.string().trim().optional(),
    carrier: z.string().trim().optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    preset: z
      .enum(["today_unfulfilled", "high_value", "pending_refunds", "overdue"])
      .optional(),
  }),
});

export const adminOrderTrackingSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    carrier: z.string().trim().min(1).optional(),
    trackingNumber: z.string().trim().min(1).optional(),
    trackingUrl: z.string().trim().optional(),
  }),
});

export const adminOrderAddressSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    type: z.enum(["shipping", "billing"]).default("shipping"),
    address: shippingAddressBody,
  }),
});

export const adminOrderFulfillmentSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    partiallyFulfilled: z.boolean(),
  }),
});

export const adminOrderNoteSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    text: z.string().trim().min(1).max(2000),
  }),
});

export const adminOrderNotifySchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    type: z.enum(["confirmation", "shipping", "custom"]),
    subject: z.string().trim().min(1).max(200).optional(),
    message: z.string().trim().min(1).max(4000).optional(),
  }),
});

export const adminOrderAdjustSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    items: z
      .array(
        z.object({
          sku: z.string().min(1),
          quantity: z.number().int().min(0),
        }),
      )
      .optional(),
    shippingCost: z.number().min(0).optional(),
    discount: z.number().min(0).optional(),
    tax: z.number().min(0).optional(),
  }),
});

export const adminOrderRefundSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    restock: z.boolean().default(false),
  }),
});

export const adminCartsQuerySchema = z.object({
  query: paginationQuerySchema.extend({
    search: z.string().trim().optional(),
    status: z.enum(["all", "active", "abandoned", "followup"]).optional(),
    hours: z.coerce.number().int().positive().default(6),
  }),
});

export const adminCartRemindSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    reminder: z.coerce.number().int().min(1).max(2).default(1),
  }),
});

export const adminWishlistsQuerySchema = z.object({
  query: paginationQuerySchema.extend({
    search: z.string().trim().optional(),
  }),
});

export const adminReviewsQuerySchema = z.object({
  query: paginationQuerySchema.extend({
    search: z.string().trim().optional(),
    productId: idSchema.optional(),
    rating: z.coerce.number().int().min(1).max(5).optional(),
  }),
});
