import { Request, Response, NextFunction } from "express";

const sanitizeValue = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith("$") || key.includes(".")) {
        continue;
      }
      result[key] = sanitizeValue(nested);
    }
    return result;
  }

  return value;
};

export const sanitizeMiddleware = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === "object") {
    req.query = sanitizeValue(req.query) as Request["query"];
  }
  if (req.params && typeof req.params === "object") {
    req.params = sanitizeValue(req.params) as Request["params"];
  }
  next();
};
