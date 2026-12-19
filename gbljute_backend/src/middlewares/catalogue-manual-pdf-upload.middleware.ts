import multer from "multer";
import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/api-error.js";
import { MAX_MANUAL_PDF_BYTES } from "../services/catalogue-manual-pdf.service.js";

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MANUAL_PDF_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype === "application/pdf") {
      callback(null, true);
      return;
    }
    callback(new ApiError(415, "Upload a PDF file", "INVALID_PDF"));
  },
});

export const handleCatalogueManualPdfUpload = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  uploader.single("pdf")(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      next(new ApiError(413, "PDF must be 25 MB or smaller", "PDF_TOO_LARGE"));
      return;
    }
    next(error);
  });
};
