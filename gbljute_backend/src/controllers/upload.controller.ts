import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import {
  cleanupLocalFiles,
  deleteCloudinaryAssets,
  uploadDesignQueue,
  uploadImageQueue,
} from "../services/upload.service.js";

export class UploadController {
  uploadProductImages = asyncHandler(async (req: Request, res: Response) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (!files.length) throw new ApiError(400, "No files uploaded", "NO_FILES");
    try {
      const data = await uploadImageQueue(files, "webp");
      res.status(201).json({ success: true, data });
    } catch (error) {
      await cleanupLocalFiles(files);
      throw error;
    }
  });
  uploadCategoryImages = asyncHandler(async (req: Request, res: Response) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (!files.length) throw new ApiError(400, "No files uploaded", "NO_FILES");
    try {
      const data = await uploadImageQueue(files, "webp");
      res.status(201).json({ success: true, data });
    } catch (error) {
      await cleanupLocalFiles(files);
      throw error;
    }
  });
  uploadImages = asyncHandler(async (req: Request, res: Response) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (!files.length) {
      throw new ApiError(400, "No files uploaded", "NO_FILES");
    }

    try {
      const data = await uploadImageQueue(files);
      res.status(201).json({ success: true, data });
    } catch (error) {
      await cleanupLocalFiles(files);
      throw error;
    }
  });

  uploadDesigns = asyncHandler(async (req: Request, res: Response) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (!files.length) {
      throw new ApiError(400, "No files uploaded", "NO_FILES");
    }

    try {
      const data = await uploadDesignQueue(files);
      res.status(201).json({ success: true, data });
    } catch (error) {
      await cleanupLocalFiles(files);
      throw error;
    }
  });

  deleteImages = asyncHandler(async (req: Request, res: Response) => {
    const data = await deleteCloudinaryAssets({
      urls: req.body?.urls,
      publicIds: req.body?.publicIds,
    });
    res.json({ success: true, data });
  });
}

export const uploadController = new UploadController();
