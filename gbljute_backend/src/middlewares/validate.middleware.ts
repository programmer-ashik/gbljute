import { Request, Response, NextFunction } from "express";
import { ZodError, ZodTypeAny } from "zod";
import { ApiError } from "../utils/api-error.js";

const normalizeQueryValue = (value: unknown): unknown => {
  if (value === "") {
    return undefined;
  }
  if (Array.isArray(value)) {
    return normalizeQueryValue(value[0]);
  }
  return value;
};

const normalizeQuery = (query: Request["query"]) => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(query ?? {})) {
    result[key] = normalizeQueryValue(value);
  }
  return result;
};

export const validate =
  (schema: ZodTypeAny) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse({
      body: req.body,
      query: normalizeQuery(req.query),
      params: req.params,
    });

    if (!result.success) {
      const error = result.error as ZodError;
      return next(
        new ApiError(
          400,
          "Validation error",
          "VALIDATION_ERROR",
          error.flatten(),
        ),
      );
    }

    const parsed = result.data;

    if (parsed.body !== undefined) {
      req.body = parsed.body;
    }
    if (parsed.query !== undefined) {
      req.query = parsed.query as Request["query"];
    }
    if (parsed.params !== undefined) {
      req.params = parsed.params as Request["params"];
    }

    next();
  };
