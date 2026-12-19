import { requirePermission } from "../middlewares/permission.middleware.js";
import { Router } from "express";
import { settingsController } from "../controllers/settings.controller.js";
import { authMiddleware, optionalAuthMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import {
  nextItemCodeQuerySchema,
  updateBusinessModeSchema,
  updatePricingSchema,
  updatePrintOptionsSchema,
  updateImportCostModeSchema,
  updateCataloguePdfTemplateSchema,
  updateContainerSettingsSchema,
  updateEmailConfigSchema,
  updateFxRatesSchema,
  updateImportLiteSchema,
  updateQuotationPdfTemplateSchema,
  updateQuotationSettingsSchema,
} from "../validations/settings.validation.js";

const router = Router();
const adminWrite = [writeLimiter, authMiddleware] as const;
const adminRead = [authMiddleware] as const;

// Public, but staff (signed in) also get the private parts such as email templates.
router.get("/", optionalAuthMiddleware, settingsController.get);
router.get("/b2b", optionalAuthMiddleware, settingsController.get);
router.get(
  "/item-code",
  ...adminRead, requirePermission("products:view"),
  validate(nextItemCodeQuerySchema),
  settingsController.nextItemCode,
);
router.patch(
  "/import-cost-mode",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updateImportCostModeSchema),
  settingsController.updateImportCostMode,
);
router.patch(
  "/print-options",
  ...adminWrite, requirePermission("products:edit"),
  validate(updatePrintOptionsSchema),
  settingsController.updatePrintOptions,
);
router.patch(
  "/pricing",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updatePricingSchema),
  settingsController.updatePricing,
);
router.patch(
  "/business",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updateBusinessModeSchema),
  settingsController.updateBusiness,
);
router.patch(
  "/b2b",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updateBusinessModeSchema),
  settingsController.updateBusiness,
);
router.patch(
  "/business-mode",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updateBusinessModeSchema),
  settingsController.updateBusiness,
);
router.patch(
  "/fx-rates",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updateFxRatesSchema),
  settingsController.updateFxRates,
);
router.patch(
  "/container",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updateContainerSettingsSchema),
  settingsController.updateContainer,
);
router.patch(
  "/quotation",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updateQuotationSettingsSchema),
  settingsController.updateQuotation,
);
router.patch(
  "/import-config",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updateImportLiteSchema),
  settingsController.updateImportLite,
);
router.patch(
  "/email-config",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updateEmailConfigSchema),
  settingsController.updateEmailConfig,
);
router.post("/email-config/test", ...adminWrite, requirePermission("settings:edit"), settingsController.sendTestEmail);
router.patch(
  "/catalogue-template",
  ...adminWrite, requirePermission("products:edit"),
  validate(updateCataloguePdfTemplateSchema),
  settingsController.updateCataloguePdfTemplate,
);
router.patch(
  "/quotation-template",
  ...adminWrite, requirePermission("settings:edit"),
  validate(updateQuotationPdfTemplateSchema),
  settingsController.updateQuotationPdfTemplate,
);
router.get(
  "/quotation-template/preview",
  ...adminRead, requirePermission("settings:view", "quotations:view"),
  settingsController.previewQuotationPdfTemplate,
);

export default router;
