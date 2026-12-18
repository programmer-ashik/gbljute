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

router.get("/hs-codes", validate(hsSearchQuerySchema), importController.hsCodes);
router.get("/duty/:hsCode", validate(hsCodeParamsSchema), importController.duty);
router.post("/calculate", writeLimiter, validate(calculateImportSchema), importController.calculate);
router.post("/container", writeLimiter, validate(calculateContainerSchema), importController.container);

export default router;
