import type { NextFunction, Request, Response } from "express";
import type { Permission } from "../constants/permissions.js";
import { ApiError } from "../utils/api-error.js";
import { getPermissions } from "../utils/permissions.js";

/**
 * Allows the request when the signed-in staff member holds at least one of the given
 * permissions. Use after authMiddleware. Customers never pass.
 */
export const requirePermission =
  (...anyOf: Permission[]) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.user) return next(new ApiError(401, "Unauthorized", "UNAUTHORIZED"));
      const granted = await getPermissions(req.user);
      if (anyOf.some((permission) => granted.includes(permission))) return next();
      return next(new ApiError(403, "Your role does not allow this. Ask an administrator for access.", "PERMISSION_DENIED"));
    } catch (error) {
      return next(error);
    }
  };
