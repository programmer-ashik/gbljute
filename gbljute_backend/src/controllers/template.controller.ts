import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { templateService } from "../services/template.service.js";
import { param } from "../utils/params.js";

export class TemplateController {
  list = asyncHandler(async (req: Request, res: Response) => {
    const data = await templateService.list({
      category: req.query.category as string | undefined,
      isActive: req.query.isActive as string | undefined,
      includeInactive: req.query.includeInactive as string | undefined,
    });
    res.status(200).json({ success: true, data });
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const data = await templateService.create(req.body, req.user?.id);
    res.status(201).json({ success: true, data });
  });

  getById = asyncHandler(async (req: Request, res: Response) => {
    const data = await templateService.getById(param(req, "id"));
    res.status(200).json({ success: true, data });
  });

  listByCategory = asyncHandler(async (req: Request, res: Response) => {
    const data = await templateService.listByCategory(param(req, "category"));
    res.status(200).json({ success: true, data });
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const data = await templateService.update(param(req, "id"), req.body);
    res.status(200).json({ success: true, data });
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    const data = await templateService.remove(param(req, "id"));
    res.status(200).json({ success: true, data });
  });
}

export const templateController = new TemplateController();
