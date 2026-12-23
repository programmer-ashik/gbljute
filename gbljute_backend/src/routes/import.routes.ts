import { requirePermission } from "../middlewares/permission.middleware.js";
import { Router } from "express";
import { importController } from "../controllers/import.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import {
  calculateContainerSchema,
  calculateImportSchema,
  hsCodeParamsSchema,
  hsSearchQuerySchema,
  updateImportCostSchema,
  upsertDutySchema,
} from "../validations/import.validation.js";

const router = Router();
const adminWrite = [writeLimiter, authMiddleware] as const;
const adminRead = [authMiddleware] as const;

router.get("/", ...adminRead, requirePermission("settings:view"), importController.get);
router.patch("/", ...adminWrite, requirePermission("settings:edit"), validate(updateImportCostSchema), importController.update);
router.post("/duty", ...adminWrite, requirePermission("settings:edit"), validate(upsertDutySchema), importController.upsertDuty);
router.delete("/duty/:hsCode", ...adminWrite, requirePermission("settings:edit"), validate(hsCodeParamsSchema), importController.removeDuty);

// The duty table is an internal reference for staff, not advice to buyers.
router.get("/hs-codes", ...adminRead, requirePermission("settings:view", "quotations:view"), validate(hsSearchQuerySchema), importController.hsCodes);
router.get("/duty/:hsCode", ...adminRead, requirePermission("settings:view", "quotations:view"), validate(hsCodeParamsSchema), importController.duty);
router.get("/rates", importController.publicRates);
// Public estimate from the admin's rates: refused unless the admin chose and reviewed them.
router.post("/calculate", writeLimiter, validate(calculateImportSchema), importController.calculate);
router.post("/container", writeLimiter, validate(calculateContainerSchema), importController.container);

export default router;
