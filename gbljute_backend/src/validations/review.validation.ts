import { z } from "zod";
import { idSchema, paginationQuerySchema } from "./common.validation.js";

export const getReviewsQuerySchema = z.object({
  query: paginationQuerySchema.extend({
    productId: idSchema,
  }),
});

export const createReviewSchema = z.object({
  body: z.object({
    productId: idSchema,
    rating: z.number().int().min(1).max(5),
    comment: z.string().min(3).max(2000).optional(),
  }),
});

export const reviewParamsSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
});

export const updateReviewSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
  body: z.object({
    rating: z.number().int().min(1).max(5).optional(),
    comment: z.string().min(3).max(2000).optional(),
  }),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>["body"];
