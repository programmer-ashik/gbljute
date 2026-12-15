import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ApiError } from "../utils/api-error.js";

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype === "image/webp") {
      callback(null, true);
      return;
    }
    callback(new ApiError(415, "Upload a WebP image", "INVALID_IMAGE_FORMAT"));
  },
});

export const handleCatalogueTemplateImageUpload = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  uploader.single("image")(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError || error instanceof ApiError) {
      next(error);
      return;
    }
    next(new ApiError(400, "Template image upload failed", "IMAGE_UPLOAD_FAILED"));
  });
};
