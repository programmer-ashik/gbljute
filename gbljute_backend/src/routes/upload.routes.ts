import { Router } from "express";
import { uploadController } from "../controllers/upload.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
import { handleDesignUpload, handleUpload } from "../middlewares/upload.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { deleteUploadsSchema } from "../validations/upload.validation.js";

const router = Router();

router.post(
  "/product-images",
  authMiddleware,
  authorize("admin"),
  writeLimiter,
  handleUpload,
  uploadController.uploadProductImages,
);

router.post(
  "/category-images",
  authMiddleware,
  authorize("admin"),
  writeLimiter,
  handleUpload,
  uploadController.uploadCategoryImages,
);

router.post(
  "/images",
  authMiddleware,
  authorize("admin"),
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
  authorize("admin"),
  writeLimiter,
  validate(deleteUploadsSchema),
  uploadController.deleteImages,
);

export default router;
