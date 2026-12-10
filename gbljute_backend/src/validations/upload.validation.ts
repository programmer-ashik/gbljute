import { z } from "zod";

export const deleteUploadsSchema = z.object({
  body: z
    .object({
      urls: z.array(z.string().min(1).max(2000)).max(80).optional(),
      publicIds: z.array(z.string().min(1).max(400)).max(80).optional(),
    })
    .refine(
      (value) => (value.urls?.length ?? 0) + (value.publicIds?.length ?? 0) > 0,
      "Provide at least one image URL or public ID",
    ),
});
