import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { requirePermission } from "../middlewares/permission.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import { staffRoleController } from "../controllers/staff-role.controller.js";
import { createStaffRoleSchema, staffRoleIdSchema, updateStaffRoleSchema } from "../validations/staff-role.validation.js";

const router = Router();
router.use(authMiddleware);

router.get("/permissions", requirePermission("staff:view"), staffRoleController.catalog);
router.get("/", requirePermission("staff:view"), staffRoleController.list);
router.post("/", writeLimiter, requirePermission("staff:edit"), validate(createStaffRoleSchema), staffRoleController.create);
router.patch("/:id", writeLimiter, requirePermission("staff:edit"), validate(updateStaffRoleSchema), staffRoleController.update);
router.delete("/:id", writeLimiter, requirePermission("staff:edit"), validate(staffRoleIdSchema), staffRoleController.remove);

export default router;
