import { z } from "zod";
import { ALL_PERMISSIONS } from "../constants/permissions.js";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");
const permissions = z.array(z.enum(ALL_PERMISSIONS as [string, ...string[]])).max(ALL_PERMISSIONS.length * 2);

export const createStaffRoleSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(300).optional(),
    permissions,
  }),
});

export const updateStaffRoleSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    name: z.string().trim().min(2).max(60).optional(),
    description: z.string().trim().max(300).optional(),
    permissions: permissions.optional(),
  }),
});

export const staffRoleIdSchema = z.object({ params: z.object({ id: objectId }) });

export const assignStaffRoleSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ staffRoleId: objectId.nullable() }),
});
