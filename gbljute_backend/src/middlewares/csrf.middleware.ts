import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";
import { isAllowedOrigin } from "../utils/cors.util.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Cross-site request forgery guard for cookie-based sign-in.
 *
 * Auth cookies are sent with SameSite=None in production, so a page on another site
 * could otherwise submit a form to this API with the user's cookies. A state-changing
 * request that relies on those cookies must show it comes from one of our own apps:
 * - an `X-Requested-With` header (another site can only send it if CORS allows that site), or
 * - an `Origin` header from the CORS allow-list.
 *
 * Requests with a Bearer token, or without auth cookies, are not affected.
 */
export const csrfMiddleware = (req: Request, _res: Response, next: NextFunction) => {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.headers.authorization?.startsWith("Bearer ")) return next();

  const usesAuthCookie = Boolean(
    req.cookies?.[env.ACCESS_TOKEN_COOKIE_NAME] || req.cookies?.[env.REFRESH_TOKEN_COOKIE_NAME],
  );
  if (!usesAuthCookie) return next();

  if (req.get("x-requested-with")) return next();

  const origin = req.get("origin");
  if (!origin || isAllowedOrigin(origin)) return next();

  return next(new ApiError(403, "Request blocked: unknown origin", "CSRF_BLOCKED"));
};
