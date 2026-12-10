import { CookieOptions, Response } from "express";
import { env } from "../config/env.js";

const durationToMs = (value: string, fallbackMs: number) => {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match) {
    return fallbackMs;
  }
  const amount = Number(match[1]);
  const unit = match[2];
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
};

const baseCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: env.COOKIE_SECURE ? "none" : "lax",
  path: "/",
  domain: env.COOKIE_DOMAIN || undefined,
});

export const visitorCookieOptions = (): CookieOptions => ({
  ...baseCookieOptions(),
  maxAge: durationToMs(env.VISITOR_COOKIE_MAX_AGE, 365 * 24 * 60 * 60 * 1000),
});

export const languageCookieOptions = (): CookieOptions => ({
  ...baseCookieOptions(),
  httpOnly: false,
  maxAge: durationToMs("365d", 365 * 24 * 60 * 60 * 1000),
});

export const setAuthCookies = (
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
) => {
  res.cookie(env.ACCESS_TOKEN_COOKIE_NAME, tokens.accessToken, {
    ...baseCookieOptions(),
    maxAge: durationToMs(env.JWT_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000),
  });
  res.cookie(env.REFRESH_TOKEN_COOKIE_NAME, tokens.refreshToken, {
    ...baseCookieOptions(),
    maxAge: durationToMs(env.JWT_REFRESH_EXPIRES_IN, 30 * 24 * 60 * 60 * 1000),
  });
};

export const clearAuthCookies = (res: Response) => {
  const options = baseCookieOptions();
  res.clearCookie(env.ACCESS_TOKEN_COOKIE_NAME, options);
  res.clearCookie(env.REFRESH_TOKEN_COOKIE_NAME, options);
};
