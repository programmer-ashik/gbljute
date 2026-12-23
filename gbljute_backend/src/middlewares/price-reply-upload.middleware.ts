import multer from "multer";
import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/api-error.js";

const MAX_BYTES = 8 * 1024 * 1024;
const XLSX_TYPES = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream",
  "application/zip",
]);

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 10 },
  fileFilter: (_req, file, callback) => {
    if (/\.xlsx$/i.test(file.originalname) && XLSX_TYPES.has(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(new ApiError(415, "Upload the Excel file (.xlsx) the factory sent back", "INVALID_XLSX"));
  },
});

/** One .xlsx file in the "file" field, up to 8 MB, kept in memory. */
export const handlePriceReplyUpload = (req: Request, res: Response, next: NextFunction) => {
  uploader.single("file")(req, res, (error: unknown) => {
    if (!error) {
      if (!req.file) return next(new ApiError(400, "Choose the Excel file to upload", "FILE_REQUIRED"));
      // .xlsx files are zip archives: they start with "PK".
      if (req.file.buffer.subarray(0, 2).toString("latin1") !== "PK") {
        return next(new ApiError(415, "This is not an Excel (.xlsx) file", "INVALID_XLSX"));
      }
      return next();
    }
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return next(new ApiError(413, "The file must be 8 MB or smaller", "FILE_TOO_LARGE"));
    }
    return next(error);
  });
};
