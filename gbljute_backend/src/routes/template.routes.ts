import { requirePermission } from "../middlewares/permission.middleware.js";
import { Router } from "express";
import { templateController } from "../controllers/template.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import {
  createTemplateSchema,
  listTemplatesQuerySchema,
  templateIdParamsSchema,
  updateTemplateSchema,
} from "../validations/template.validation.js";

const router = Router();
const adminWrite = [writeLimiter, authMiddleware] as const;

router.get("/", validate(listTemplatesQuerySchema), templateController.list);
router.get("/category/:category", templateController.listByCategory);
router.get("/:id", validate(templateIdParamsSchema), templateController.getById);
router.post("/", ...adminWrite, requirePermission("products:edit"), validate(createTemplateSchema), templateController.create);
router.patch("/:id", ...adminWrite, requirePermission("products:edit"), validate(updateTemplateSchema), templateController.update);
router.delete("/:id", ...adminWrite, requirePermission("products:edit"), validate(templateIdParamsSchema), templateController.remove);

export default router;
