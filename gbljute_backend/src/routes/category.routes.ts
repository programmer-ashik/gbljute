import { Router } from "express";
import { categoryController } from "../container.js";
import { authMiddleware, optionalAuthMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import {
  createCategorySchema,
  updateCategorySchema,
  categoryParamsSchema,
  categoryReadParamsSchema,
  getCategoriesQuerySchema,
  toggleStatusSchema,
  bulkToggleSchema,
  bulkDeleteSchema,
  bulkRestoreSchema,
  deleteCategorySchema,
  getDeletedCategoriesQuerySchema,
} from "../validations/category.validation.js";

const router = Router();

const adminWrite = [
  writeLimiter,
  authMiddleware,
  authorize("admin"),
] as const;

router.get(
  "/",
  optionalAuthMiddleware,
  validate(getCategoriesQuerySchema),
  categoryController.getAllCategories,
);
router.get(
  "/tree",
  optionalAuthMiddleware,
  validate(getCategoriesQuerySchema),
  categoryController.getCategoryTree,
);
router.get(
  "/dashboard/stats",
  authMiddleware,
  authorize("admin"),
  categoryController.getDashboardStats,
);
router.get(
  "/deleted",
  authMiddleware,
  authorize("admin"),
  validate(getDeletedCategoriesQuerySchema),
  categoryController.getDeletedCategories,
);
router.get(
  "/analytics",
  authMiddleware,
  authorize("admin"),
  validate(getCategoriesQuerySchema),
  categoryController.getCategoryAnalytics,
);

router.patch(
  "/bulk/toggle",
  ...adminWrite,
  validate(bulkToggleSchema),
  categoryController.bulkToggleStatus,
);
router.delete(
  "/bulk",
  ...adminWrite,
  validate(bulkDeleteSchema),
  categoryController.bulkDelete,
);
router.patch(
  "/bulk/restore",
  ...adminWrite,
  validate(bulkRestoreSchema),
  categoryController.bulkRestore,
);

router.post(
  "/",
  ...adminWrite,
  validate(createCategorySchema),
  categoryController.createCategory,
);

router.get(
  "/:id/sub-categories",
  optionalAuthMiddleware,
  validate(categoryReadParamsSchema),
  categoryController.getSubCategories,
);
router.get(
  "/:id/stats",
  validate(categoryReadParamsSchema),
  categoryController.getCategoryStats,
);
router.patch(
  "/:id/toggle",
  ...adminWrite,
  validate(toggleStatusSchema),
  categoryController.toggleCategoryStatus,
);
router.patch(
  "/:id/restore",
  ...adminWrite,
  validate(categoryParamsSchema),
  categoryController.restoreCategory,
);
router.delete(
  "/:id/permanent",
  writeLimiter,
  authMiddleware,
  authorize("super_admin"),
  validate(deleteCategorySchema),
  categoryController.permanentDelete,
);

router.get(
  "/:id",
  optionalAuthMiddleware,
  validate(categoryReadParamsSchema),
  categoryController.getCategoryById,
);
router.patch(
  "/:id",
  ...adminWrite,
  validate(updateCategorySchema),
  categoryController.updateCategory,
);
router.delete(
  "/:id",
  ...adminWrite,
  validate(deleteCategorySchema),
  categoryController.softDeleteCategory,
);

export default router;
