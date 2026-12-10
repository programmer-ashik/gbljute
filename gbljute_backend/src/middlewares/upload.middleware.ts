import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ApiError } from "../utils/api-error.js";
import { UPLOAD_TEMP_DIR } from "../services/upload.service.js";

fs.mkdirSync(UPLOAD_TEMP_DIR, { recursive: true });

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_TEMP_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
    cb(null, `${Date.now()}-${randomBytes(6).toString("hex")}${ext}`);
  },
});

const uploader = multer({
  storage,
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 12,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error("Only JPEG, PNG, WebP, GIF, and AVIF images are allowed"));
  },
});

export const uploadProductImages = uploader.array("files", 12);

export const handleUpload = (req: Request, res: Response, next: NextFunction) => {
  uploadProductImages(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      next(error);
      return;
    }
    const message = error instanceof Error ? error.message : "File upload error";
    next(new ApiError(400, message, "FILE_UPLOAD_ERROR"));
  });
};

const DESIGN_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "application/pdf",
]);

const designUploader = multer({
  storage,
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (DESIGN_MIME.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error("Only JPEG, PNG, WebP, GIF, SVG, and PDF files are allowed"));
  },
});

export const uploadDesignFiles = designUploader.array("files", 5);

export const handleDesignUpload = (req: Request, res: Response, next: NextFunction) => {
  uploadDesignFiles(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      next(error);
      return;
    }
    const message = error instanceof Error ? error.message : "File upload error";
    next(new ApiError(400, message, "FILE_UPLOAD_ERROR"));
  });
};
