import { Request, Response, NextFunction } from "express";
import { localizePayload } from "../utils/language.util.js";

export const localizeResponseMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const originalJson = res.json.bind(res);

  res.json = ((body?: unknown) => {
    const language = req.language ?? "en";
    return originalJson(localizePayload(body, language));
  }) as typeof res.json;

  next();
};
