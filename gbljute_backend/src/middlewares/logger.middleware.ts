import { Request, Response, NextFunction } from "express";
import logger from "../config/logger.js";

export const loggerMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const startedAt = Date.now();

  res.on("finish", () => {
    logger.http(
      `${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - startedAt}ms`,
      { requestId: req.requestId },
    );
  });

  next();
};
