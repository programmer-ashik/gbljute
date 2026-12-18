import { Router } from "express";
import { settingsController } from "../controllers/settings.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import {
  nextItemCodeQuerySchema,
  updateBusinessModeSchema,
  updatePricingSchema,
  updateCataloguePdfTemplateSchema,
  updateContainerSettingsSchema,
  updateEmailConfigSchema,
  updateFxRatesSchema,
  updateImportLiteSchema,
  updateQuotationPdfTemplateSchema,
  updateQuotationSettingsSchema,
} from "../validations/settings.validation.js";

const router = Router();
const adminWrite = [writeLimiter, authMiddleware, authorize("admin")] as const;
const adminRead = [authMiddleware, authorize("admin")] as const;

router.get("/", settingsController.get);
router.get("/b2b", settingsController.get);
router.get(
  "/item-code",
  ...adminRead,
  validate(nextItemCodeQuerySchema),
  settingsController.nextItemCode,
);
router.patch(
  "/pricing",
  ...adminWrite,
  validate(updatePricingSchema),
  settingsController.updatePricing,
);
router.patch(
  "/business",
  ...adminWrite,
  validate(updateBusinessModeSchema),
  settingsController.updateBusiness,
);
router.patch(
  "/b2b",
  ...adminWrite,
  validate(updateBusinessModeSchema),
  settingsController.updateBusiness,
);
router.patch(
  "/business-mode",
  ...adminWrite,
  validate(updateBusinessModeSchema),
  settingsController.updateBusiness,
);
router.patch(
  "/fx-rates",
  ...adminWrite,
  validate(updateFxRatesSchema),
  settingsController.updateFxRates,
);
router.patch(
  "/container",
  ...adminWrite,
  validate(updateContainerSettingsSchema),
  settingsController.updateContainer,
);
router.patch(
  "/quotation",
  ...adminWrite,
  validate(updateQuotationSettingsSchema),
  settingsController.updateQuotation,
);
router.patch(
  "/import-config",
  ...adminWrite,
  validate(updateImportLiteSchema),
  settingsController.updateImportLite,
);
router.patch(
  "/email-config",
  ...adminWrite,
  validate(updateEmailConfigSchema),
  settingsController.updateEmailConfig,
);
router.patch(
  "/catalogue-template",
  ...adminWrite,
  validate(updateCataloguePdfTemplateSchema),
  settingsController.updateCataloguePdfTemplate,
);
router.patch(
  "/quotation-template",
  ...adminWrite,
  validate(updateQuotationPdfTemplateSchema),
  settingsController.updateQuotationPdfTemplate,
);
router.get(
  "/quotation-template/preview",
  ...adminRead,
  settingsController.previewQuotationPdfTemplate,
);

export default router;
