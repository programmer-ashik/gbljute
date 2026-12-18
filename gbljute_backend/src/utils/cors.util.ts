import type { CorsOptions } from "cors";
import { env } from "../config/env.js";

const configuredOrigins = env.CORS_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const PRIVATE_HOST_RE =
  /^(localhost|127\.0\.0\.1|\[::1\]|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})$/;

const DEV_PORTS = new Set(["", "3000", "4173", "5000", "5173"]);

const isAllowedDevLanOrigin = (origin: string): boolean => {
  if (env.NODE_ENV === "production") {
    return false;
  }

  try {
    const url = new URL(origin);
    return PRIVATE_HOST_RE.test(url.hostname) && DEV_PORTS.has(url.port);
  } catch {
    return false;
  }
};

/** True for origins listed in CORS_ORIGIN, plus private-network dev origins outside production. */
export const isAllowedOrigin = (origin: string): boolean =>
  configuredOrigins.includes(origin) || isAllowedDevLanOrigin(origin);

export const corsOptions: CorsOptions = {
  credentials: true,
  origin: (origin, callback) => {
    if (!origin || isAllowedOrigin(origin)) {
      callback(null, true);
      return;
    }

    callback(null, false);
  },
};
