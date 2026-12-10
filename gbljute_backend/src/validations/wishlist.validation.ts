import { z } from "zod";
import { idSchema } from "./common.validation.js";

export const addWishlistItemSchema = z.object({
  body: z.object({
    productId: idSchema,
  }),
});

export const wishlistProductParamsSchema = z.object({
  params: z.object({
    productId: idSchema,
  }),
});

export type AddWishlistItemInput = z.infer<typeof addWishlistItemSchema>["body"];
