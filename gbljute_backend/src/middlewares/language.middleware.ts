import { Request, Response, NextFunction } from "express";
import { PreferredLanguage } from "../models/user.model.js";
import { env } from "../config/env.js";
import { languageCookieOptions } from "../utils/cookie.util.js";
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  normalizeLocale,
} from "../constants/locales.js";

export const resolveLanguage = (req: Request): PreferredLanguage => {
  const fromQuery = normalizeLocale(req.query.lang);
  if (fromQuery) return fromQuery;

  const fromHeader = normalizeLocale(req.header("x-language"));
  if (fromHeader) return fromHeader;

  const fromCookie = normalizeLocale(
    req.cookies?.[env.LANGUAGE_COOKIE_NAME] ?? req.cookies?.language,
  );
  if (fromCookie) return fromCookie;

  const accept = req.header("accept-language")?.toLowerCase() ?? "";
  for (const locale of SUPPORTED_LOCALES) {
    if (accept.startsWith(locale)) return locale;
  }

  return DEFAULT_LOCALE;
};

export const languageMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  req.language = resolveLanguage(req);
  res.setHeader("Content-Language", req.language);

  const fromQuery = normalizeLocale(req.query.lang);
  if (fromQuery) {
    res.cookie(env.LANGUAGE_COOKIE_NAME, fromQuery, languageCookieOptions());
  }
  next();
};

export const supportedLanguages = SUPPORTED_LOCALES;
