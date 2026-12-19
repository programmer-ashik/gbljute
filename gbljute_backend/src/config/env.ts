import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(5003),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16, "JWT_REFRESH_SECRET must be at least 16 characters")
    .optional(),
  JWT_REFRESH_EXPIRES_IN: z.string().default("30d"),
  CORS_ORIGIN: z.string().min(1, "CORS_ORIGIN is required"),
  COOKIE_SECRET: z
    .string()
    .min(16, "COOKIE_SECRET must be at least 16 characters")
    .default("change-this-cookie-secret"),
  COOKIE_DOMAIN: z.string().optional().default(""),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((value) => value === "true"),
  VISITOR_COOKIE_NAME: z.string().default("visitorId"),
  VISITOR_COOKIE_MAX_AGE: z.string().default("365d"),
  ACCESS_TOKEN_COOKIE_NAME: z.string().default("accessToken"),
  REFRESH_TOKEN_COOKIE_NAME: z.string().default("refreshToken"),
  LANGUAGE_COOKIE_NAME: z.string().default("lang"),
  SMTP_HOST: z.string().min(1, "SMTP_HOST is required"),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((value) => value === "true"),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  SMTP_FROM: z.string().min(1, "SMTP_FROM is required"),
  APP_PUBLIC_URL: z
    .string()
    .url()
    .default(
      process.env.NODE_ENV === "production"
        ? "https://www.gbltrade.es"
        : "http://localhost:3000",
    ),
  ADMIN_EMAIL: z.string().email().default("admin@example.com"),
  STRIPE_SECRET_KEY: z.string().optional().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(""),
  LOG_LEVEL: z
    .enum(["error", "warn", "info", "http", "verbose", "debug", "silly"])
    .default("info"),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
  CLOUDINARY_FOLDER: z.string().optional().default("gbljute"),
  // Address of the admin panel, for staff invitation links when the request has no allowed Origin.
  ADMIN_APP_URL: z.string().url().optional(),
  // Encrypts staff two-factor secrets at rest. Falls back to JWT_SECRET when unset.
  TWO_FACTOR_ENCRYPTION_KEY: z.string().min(32).optional(),
  UPLOAD_CONCURRENCY: z.coerce.number().int().positive().max(6).default(2),
  TRANSLATION_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .max(30_000)
    .default(5_000),
  TRANSLATION_CREATE_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .max(30_000)
    .default(4_500),
  TRANSLATION_JOB_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .max(600_000)
    .default(120_000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Invalid environment variables:",
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

export const env = {
  ...parsed.data,
  JWT_REFRESH_SECRET: parsed.data.JWT_REFRESH_SECRET ?? parsed.data.JWT_SECRET,
};
