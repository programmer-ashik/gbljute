import { requirePermission } from "../middlewares/permission.middleware.js";
import { Router } from "express";
import { quotationController } from "../controllers/quotation.controller.js";
import { authMiddleware, optionalAuthMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import {
  createQuotationSchema,
  listQuotationsQuerySchema,
  quotationIdParamsSchema,
  sendQuotationSchema,
  updateQuotationSchema,
  updateQuotationStatusSchema,
  setLinePriceSchema,
} from "../validations/quotation.validation.js";

const router = Router();
const admin = [authMiddleware] as const;
const adminWrite = [writeLimiter, authMiddleware] as const;

router.post(
  "/preview",
  writeLimiter,
  authMiddleware,
  validate(createQuotationSchema),
  quotationController.preview,
);

router.post(
  "/",
  writeLimiter,
  authMiddleware,
  validate(createQuotationSchema),
  quotationController.create,
);

router.get("/my", authMiddleware, quotationController.listMine);
router.get("/:id/pdf", authMiddleware, validate(quotationIdParamsSchema), quotationController.pdf);
router.post(
  "/:id/submit",
  writeLimiter,
  authMiddleware,
  validate(quotationIdParamsSchema),
  quotationController.submit,
);

router.get("/", ...admin, requirePermission("quotations:view"), validate(listQuotationsQuerySchema), quotationController.list);
router.get(
  "/:id",
  optionalAuthMiddleware,
  validate(quotationIdParamsSchema),
  quotationController.getById,
);
router.patch(
  "/:id",
  writeLimiter,
  optionalAuthMiddleware,
  validate(updateQuotationSchema),
  quotationController.update,
);
router.patch(
  "/:id/items/:index/price",
  ...adminWrite, requirePermission("quotations:edit"),
  validate(setLinePriceSchema),
  quotationController.setLinePrice,
);
router.patch(
  "/:id/status",
  ...adminWrite, requirePermission("quotations:edit"),
  validate(updateQuotationStatusSchema),
  quotationController.updateStatus,
);
router.post("/:id/send", ...adminWrite, requirePermission("quotations:edit"), validate(sendQuotationSchema), quotationController.send);
router.delete("/:id", ...adminWrite, requirePermission("quotations:edit"), validate(quotationIdParamsSchema), quotationController.remove);

export default router;
