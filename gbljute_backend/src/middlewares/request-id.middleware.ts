import { randomUUID } from "crypto";
import { Request, Response, NextFunction } from "express";

export const requestIdMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const headerId = req.header("x-request-id");
  const requestId = headerId && headerId.trim() ? headerId.trim() : randomUUID();

  req.requestId = requestId;
  res.setHeader("x-request-id", requestId);
  next();
};
