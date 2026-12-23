import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { portService } from "../services/port.service.js";
import { canSeePrices } from "../utils/price-access.js";
import { param } from "../utils/params.js";

export class PortController {
  listActive = asyncHandler(async (req: Request, res: Response) => {
    const data = await portService.listActive(await canSeePrices(req.user ?? null));
    res.setHeader("Vary", "Authorization, Cookie");
    res.status(200).json({ success: true, data });
  });

  listAll = asyncHandler(async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await portService.listAll() });
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    res.status(201).json({ success: true, data: await portService.create(req.body) });
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await portService.update(param(req, "id"), req.body) });
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await portService.remove(param(req, "id")) });
  });
}

export const portController = new PortController();
