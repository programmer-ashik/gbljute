import { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/api-error.js";
import { verifyToken } from "../utils/jwt.js";
import { User } from "../models/user.model.js";
import { env } from "../config/env.js";

const extractAccessToken = (req: Request) => {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    return header.slice(7);
  }
  const fromCookie = req.cookies?.[env.ACCESS_TOKEN_COOKIE_NAME];
  return typeof fromCookie === "string" ? fromCookie : undefined;
};

const attachUser = async (req: Request, res: Response) => {
  const token = extractAccessToken(req);
  if (!token) {
    return false;
  }

  const payload = verifyToken(token);
  const user = await User.findById(payload.sub).select(
    "role isActive preferredLanguage tokenVersion email staffRole",
  );

  if (!user || !user.isActive) {
    throw new ApiError(401, "Unauthorized", "UNAUTHORIZED");
  }

  if ((payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
    throw new ApiError(401, "Token is no longer valid", "UNAUTHORIZED");
  }

  req.user = {
    id: String(user._id),
    role: user.role,
    preferredLanguage: user.preferredLanguage,
    email: user.email,
    staffRoleId: user.staffRole ? String(user.staffRole) : null,
  };

  const explicitLang =
    String(req.query.lang ?? "") || req.header("x-language") || "";
  if (!explicitLang && user.preferredLanguage) {
    req.language = user.preferredLanguage;
    res.setHeader("Content-Language", req.language);
  }

  return true;
};

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const attached = await attachUser(req, res);
    if (!attached) {
      return next(new ApiError(401, "Unauthorized", "UNAUTHORIZED"));
    }
    return next();
  } catch (error) {
    if (error instanceof ApiError) {
      return next(error);
    }
    return next(new ApiError(401, "Invalid or expired token", "UNAUTHORIZED"));
  }
};

export const optionalAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    await attachUser(req, res);
    return next();
  } catch {
    return next();
  }
};
