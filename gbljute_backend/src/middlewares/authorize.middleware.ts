import { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/api-error.js";
import { UserRole } from "../models/user.model.js";

export const authorize =
  (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new ApiError(401, "Unauthorized", "UNAUTHORIZED"));
    }

    if (req.user.role === "super_admin") {
      return next();
    }

    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, "Forbidden", "FORBIDDEN"));
    }

    return next();
  };
