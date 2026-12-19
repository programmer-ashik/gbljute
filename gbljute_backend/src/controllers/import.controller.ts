import { ApiError } from "../utils/api-error.js";
import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { importCostService } from "../services/import-cost.service.js";
import { param } from "../utils/params.js";

export class ImportController {
  get = asyncHandler(async (_req: Request, res: Response) => {
    const data = await importCostService.get();
    res.status(200).json({ success: true, data });
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const data = await importCostService.update(req.body, req.user?.id);
    res.status(200).json({ success: true, data });
  });

  upsertDuty = asyncHandler(async (req: Request, res: Response) => {
    const data = await importCostService.upsertDuty(req.body, req.user?.id);
    res.status(200).json({ success: true, data });
  });

  removeDuty = asyncHandler(async (req: Request, res: Response) => {
    const data = await importCostService.removeDuty(param(req, "hsCode"));
    res.status(200).json({ success: true, data });
  });

  hsCodes = asyncHandler(async (req: Request, res: Response) => {
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const data = await importCostService.searchHs(search);
    res.status(200).json({ success: true, data });
  });

  duty = asyncHandler(async (req: Request, res: Response) => {
    const data = await importCostService.dutyFor(param(req, "hsCode"));
    res.status(200).json({ success: true, data });
  });

  calculate = asyncHandler(async (req: Request, res: Response) => {
    if (!(await importCostService.adminRatesActive())) {
      throw new ApiError(409, "Import cost rates are not published. Enter your own costs in the calculator.", "IMPORT_RATES_NOT_SET");
    }
    const data = await importCostService.calculate(req.body);
    res.status(200).json({ success: true, data });
  });

  container = asyncHandler(async (req: Request, res: Response) => {
    const data = await importCostService.containerCapacity(req.body);
    res.status(200).json({ success: true, data });
  });
}

export const importController = new ImportController();
