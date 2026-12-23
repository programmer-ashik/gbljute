import { Router } from "express";
import { portController } from "../controllers/port.controller.js";
import { authMiddleware, optionalAuthMiddleware } from "../middlewares/auth.middleware.js";
import { requirePermission } from "../middlewares/permission.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createPortSchema, portIdSchema, updatePortSchema } from "../validations/port.validation.js";

const router = Router();

router.get("/", optionalAuthMiddleware, portController.listActive);
router.get("/all", authMiddleware, requirePermission("settings:view", "quotations:view", "suppliers:view"), portController.listAll);
router.post("/", writeLimiter, authMiddleware, requirePermission("settings:edit"), validate(createPortSchema), portController.create);
router.patch("/:id", writeLimiter, authMiddleware, requirePermission("settings:edit"), validate(updatePortSchema), portController.update);
router.delete("/:id", writeLimiter, authMiddleware, requirePermission("settings:edit"), validate(portIdSchema), portController.remove);

export default router;
