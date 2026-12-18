import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { settingsService } from "../services/settings.service.js";
import { quotationService } from "../services/quotation.service.js";
import { clearPriceVisibilityCache } from "../utils/price-access.js";

export class SettingsController {
  get = asyncHandler(async (_req: Request, res: Response) => {
    const data = await settingsService.get();
    res.status(200).json({ success: true, data });
  });

  updateCataloguePdfTemplate = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updateCataloguePdfTemplate(req.body);
    res.status(200).json({ success: true, data });
  });

  updatePricing = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updatePricing(req.body);
    clearPriceVisibilityCache();
    res.status(200).json({ success: true, data });
  });

  updateBusiness = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updateBusiness(req.body);
    res.status(200).json({ success: true, data });
  });

  updateFxRates = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updateFxRates(req.body);
    res.status(200).json({ success: true, data });
  });

  updateContainer = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updateContainer(req.body);
    res.status(200).json({ success: true, data });
  });

  updateQuotation = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updateQuotation(req.body);
    res.status(200).json({ success: true, data });
  });

  updateImportLite = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updateImportLite(req.body);
    res.status(200).json({ success: true, data });
  });

  updateEmailConfig = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updateEmailConfig(req.body);
    res.status(200).json({ success: true, data });
  });

  updateQuotationPdfTemplate = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updateQuotationPdfTemplate(req.body);
    res.status(200).json({ success: true, data });
  });

  previewQuotationPdfTemplate = asyncHandler(async (_req: Request, res: Response) => {
    const buffer = await quotationService.previewTemplatePdf();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="quotation-template-preview.pdf"');
    res.send(buffer);
  });

  nextItemCode = asyncHandler(async (req: Request, res: Response) => {
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const itemCode = await settingsService.nextItemCode(category);
    res.status(200).json({ success: true, data: { itemCode } });
  });
}

export const settingsController = new SettingsController();
