// src/middlewares/error-handler.ts
import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { ApiError } from "../utils/api-error.js";
import logger from "../config/logger.js";
import { getApiMessage } from "../utils/language.util.js";
import { PreferredLanguage } from "../models/user.model.js";

// Extend Express Request to include requestId
declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

const sendError = (
  res: Response,
  statusCode: number,
  message: string,
  code?: string,
  errors?: unknown,
  language: PreferredLanguage = "en",
) => {
  const response: any = {
    success: false,
    message: getApiMessage(code, message, language),
  };

  if (code) response.code = code;
  if (errors !== undefined) response.errors = errors;

  return res.status(statusCode).json(response);
};

export const notFoundHandler = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  next(
    new ApiError(
      404,
      `Route ${req.method} ${req.originalUrl} not found`,
      "NOT_FOUND",
    ),
  );
};

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
) => {
  const requestId = (req as any).requestId || "unknown";
  const language = req.language ?? "en";

  if (err instanceof ApiError) {
    if (err.statusCode >= 500) {
      logger.error(`[${requestId}] ${err.stack || err.message}`);
    } else {
      logger.warn(
        `[${requestId}] ${err.message}${err.code ? ` (${err.code})` : ""}`,
      );
    }
    return sendError(
      res,
      err.statusCode,
      err.message,
      err.code,
      err.errors,
      language,
    );
  }

  logger.error(`[${requestId}] ${err.stack || err.message}`);

  // 2. Handle Zod validation errors
  if (err instanceof ZodError) {
    const formattedErrors = err.errors.map((e) => ({
      field: e.path.join("."),
      message: e.message,
    }));
    return sendError(
      res,
      400,
      "Validation error",
      "VALIDATION_ERROR",
      formattedErrors,
      language,
    );
  }

  // 3. Handle JWT errors using jwt object
  if (err instanceof jwt.JsonWebTokenError) {
    return sendError(res, 401, "Invalid token", "INVALID_TOKEN", undefined, language);
  }

  if (err instanceof jwt.TokenExpiredError) {
    return sendError(res, 401, "Token expired", "TOKEN_EXPIRED", undefined, language);
  }

  if (err instanceof jwt.NotBeforeError) {
    return sendError(res, 401, "Token not active", "TOKEN_NOT_ACTIVE", undefined, language);
  }

  // 4. Handle Mongoose errors
  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, 400, "Invalid ID format", "INVALID_ID", undefined, language);
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors).map((item) => item.message);
    return sendError(
      res,
      400,
      "Validation error",
      "MONGOOSE_VALIDATION_ERROR",
      errors,
      language,
    );
  }

  if (err instanceof mongoose.Error.DocumentNotFoundError) {
    return sendError(res, 404, "Document not found", "NOT_FOUND", undefined, language);
  }

  // 5. Handle MongoDB duplicate key error (code 11000)
  const mongoError = err as Error & {
    code?: number;
    keyValue?: unknown;
    keyPattern?: unknown;
  };
  if (mongoError.code === 11000) {
    const field = mongoError.keyPattern
      ? Object.keys(mongoError.keyPattern)[0]
      : "field";
    return sendError(
      res,
      409,
      `Duplicate key error: ${field} already exists`,
      "DUPLICATE_KEY",
      mongoError.keyValue,
      language,
    );
  }

  // 6. Handle JSON parse errors
  if (err instanceof SyntaxError && "body" in err) {
    return sendError(res, 400, "Invalid JSON payload", "INVALID_JSON", undefined, language);
  }

  // 7. Handle rate limit errors
  if (err.name === "RateLimitError" || (err as any).code === "RATE_LIMIT") {
    return sendError(res, 429, "Too many requests", "RATE_LIMIT_EXCEEDED", undefined, language);
  }

  // 8. Handle multer file upload errors
  if (err.name === "MulterError") {
    const message = (err as any).message || "File upload error";
    return sendError(res, 400, message, "FILE_UPLOAD_ERROR", undefined, language);
  }

  // 9. Default: Unknown server error
  // Don't expose error details in production
  const isProduction = process.env.NODE_ENV === "production";
  const message = isProduction
    ? "Internal Server Error"
    : err.message || "Internal Server Error";

  return sendError(
    res,
    500,
    message,
    "INTERNAL_SERVER_ERROR",
    isProduction ? undefined : { stack: err.stack },
    language,
  );
};
