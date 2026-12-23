import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { settingsService } from "../services/settings.service.js";
import { importCostService } from "../services/import-cost.service.js";
import { quotationService } from "../services/quotation.service.js";
import { canSeePrices, clearPriceVisibilityCache } from "../utils/price-access.js";
import { clearEmailSettingsCache, emailService } from "../services/email.service.js";
import { ApiError } from "../utils/api-error.js";

const STAFF_ROLES = new Set(["admin", "super_admin", "vendor"]);
/** Internal settings: the admin email and templates, and the bank details on quotation PDFs. */
const PRIVATE_KEYS = ["emailConfig", "quotationPdfTemplate", "updatedBy"] as const;

export class SettingsController {
  get = asyncHandler(async (req: Request, res: Response) => {
    const settings = await settingsService.get();
    if (req.user && STAFF_ROLES.has(req.user.role)) {
      res.status(200).json({ success: true, data: settings });
      return;
    }
    // The website reads business mode, prices, currency and container sizes; nothing private.
    const data = (typeof settings.toObject === "function" ? settings.toObject() : { ...settings }) as Record<string, unknown>;
    for (const key of PRIVATE_KEYS) delete data[key];
    // Print options: only active ones, and their prices only for buyers who may see prices.
    const showPrices = await canSeePrices(req.user ?? null);
    const printOptions = Array.isArray(data.printOptions) ? (data.printOptions as Array<Record<string, unknown>>) : [];
    data.printOptions = printOptions
      .filter((option) => option.active !== false)
      .map(({ extraPrice, ...option }) => (showPrices ? { ...option, extraPrice } : option));
    res.setHeader("Vary", "Authorization, Cookie");
    res.status(200).json({ success: true, data });
  });

  sendTestEmail = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user?.email) throw new ApiError(401, "Unauthorized");
    clearEmailSettingsCache();
    const sent = await emailService.sendTestEmail(req.user.email, "");
    if (!sent) {
      throw new ApiError(502, "The mail server refused the message. Check the SMTP settings on the server.", "EMAIL_FAILED");
    }
    res.status(200).json({ success: true, data: { to: req.user.email } });
  });

  updateCataloguePdfTemplate = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updateCataloguePdfTemplate(req.body);
    res.status(200).json({ success: true, data });
  });

  updateImportCostMode = asyncHandler(async (req: Request, res: Response) => {
    if (req.body.importCostMode === "admin-rates" && !(await importCostService.ratesReviewed())) {
      throw new ApiError(
        409,
        "Review and save the freight and import rates on the Import cost page first.",
        "IMPORT_RATES_NOT_REVIEWED",
      );
    }
    const data = await settingsService.updateImportCostMode(req.body.importCostMode);
    res.status(200).json({ success: true, data });
  });

  updatePrintOptions = asyncHandler(async (req: Request, res: Response) => {
    const data = await settingsService.updatePrintOptions(req.body.printOptions);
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
    clearEmailSettingsCache();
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
