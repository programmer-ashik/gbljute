import { randomUUID } from "node:crypto";
import { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";
import { Visit } from "../models/visit.model.js";
import { resolveLanguage } from "./language.middleware.js";
import { visitorCookieOptions } from "../utils/cookie.util.js";

const shouldLogVisit = (req: Request) => {
  if (req.method === "OPTIONS") {
    return false;
  }
  if (req.path === "/health") {
    return false;
  }
  return req.originalUrl.startsWith("/api/");
};

export const cookieMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const cookieName = env.VISITOR_COOKIE_NAME;
  let visitorId = String(req.cookies?.[cookieName] ?? "");

  if (!visitorId) {
    visitorId = randomUUID();
    res.cookie(cookieName, visitorId, visitorCookieOptions());
  }

  req.visitorId = visitorId;

  if (shouldLogVisit(req)) {
    void Visit.create({
      visitorId,
      path: req.originalUrl.split("?")[0],
      method: req.method,
      language: resolveLanguage(req),
      userAgent: req.get("user-agent") ?? undefined,
    }).catch(() => undefined);
  }

  next();
};
