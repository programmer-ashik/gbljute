import { Router } from "express";
import { importController } from "../controllers/import.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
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
const adminWrite = [writeLimiter, authMiddleware, authorize("admin")] as const;
const adminRead = [authMiddleware, authorize("admin")] as const;

router.get("/", ...adminRead, importController.get);
router.patch("/", ...adminWrite, validate(updateImportCostSchema), importController.update);
router.post("/duty", ...adminWrite, validate(upsertDutySchema), importController.upsertDuty);
router.delete("/duty/:hsCode", ...adminWrite, validate(hsCodeParamsSchema), importController.removeDuty);

router.get("/hs-codes", validate(hsSearchQuerySchema), importController.hsCodes);
router.get("/duty/:hsCode", validate(hsCodeParamsSchema), importController.duty);
router.post("/calculate", writeLimiter, validate(calculateImportSchema), importController.calculate);
router.post("/container", writeLimiter, validate(calculateContainerSchema), importController.container);

export default router;
