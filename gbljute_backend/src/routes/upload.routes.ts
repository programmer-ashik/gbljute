import { requirePermission } from "../middlewares/permission.middleware.js";
import { Router } from "express";
import { uploadController } from "../controllers/upload.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { handleDesignUpload, handleUpload } from "../middlewares/upload.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { deleteUploadsSchema } from "../validations/upload.validation.js";

const router = Router();

router.post(
  "/product-images",
  authMiddleware,
  requirePermission("products:edit"),
  writeLimiter,
  handleUpload,
  uploadController.uploadProductImages,
);

router.post(
  "/category-images",
  authMiddleware,
  requirePermission("products:edit"),
  writeLimiter,
  handleUpload,
  uploadController.uploadCategoryImages,
);

router.post(
  "/images",
  authMiddleware,
  requirePermission("products:edit", "content:edit"),
  handleUpload,
  uploadController.uploadImages,
);

router.post(
  "/designs",
  writeLimiter,
  handleDesignUpload,
  uploadController.uploadDesigns,
);

router.post(
  "/delete",
  authMiddleware,
  requirePermission("products:edit", "content:edit"),
  writeLimiter,
  validate(deleteUploadsSchema),
  uploadController.deleteImages,
);

export default router;
