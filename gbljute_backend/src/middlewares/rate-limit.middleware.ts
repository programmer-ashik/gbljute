import rateLimit from "express-rate-limit";
import type { Request } from "express";

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests",
    code: "RATE_LIMITED",
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts",
    code: "RATE_LIMITED",
  },
});

export const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many write requests",
    code: "RATE_LIMITED",
  },
});

/**
 * Failed sign-ins per account, from any IP address: slows password guessing that is
 * spread across many addresses. Successful sign-ins are not counted.
 */
export const loginAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) =>
    `login:${String((req.body as { email?: unknown } | undefined)?.email ?? "").trim().toLowerCase()}`,
  message: {
    success: false,
    message: "Too many failed sign-in attempts for this account. Try again in 15 minutes.",
    code: "RATE_LIMITED",
  },
});
