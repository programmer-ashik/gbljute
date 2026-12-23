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

  /**
   * Which cost rule applies, and the admin's reviewed rates when "Use my rates" is on, so the
   * website can pre-fill the buyer's calculator. No duty table: duty depends on the buyer's goods.
   */
  publicRates = asyncHandler(async (_req: Request, res: Response) => {
    const active = await importCostService.adminRatesActive();
    const config = active ? await importCostService.get() : null;
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      success: true,
      data: {
        importCostMode: active ? "admin-rates" : "buyer",
        rates: config
          ? {
              currency: config.defaultCurrency,
              seaFreightTwenty: config.seaFreightTwenty,
              seaFreightForty: config.seaFreightForty,
              insurancePercentage: config.insurancePercentage,
              vatRate: config.vatRate,
              handlingFee: config.handlingFee,
              documentationFee: config.documentationFee,
            }
          : null,
      },
    });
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
