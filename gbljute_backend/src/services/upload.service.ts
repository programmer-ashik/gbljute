import { v2 as cloudinary } from "cloudinary";
import fs from "node:fs/promises";
import path from "node:path";
import PQueue from "p-queue";
import { env } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";
import logger from "../config/logger.js";
import { mediaInUse } from "./media-usage.service.js";

export const UPLOAD_TEMP_DIR = path.resolve(process.cwd(), "uploads/temp");

export type UploadedAsset = {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
  format?: string;
  bytes?: number;
  originalName: string;
};

const unlinkQuiet = async (filePath?: string) => {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch {
    /* already removed */
  }
};

export const ensureTempUploadDir = async () => {
  await fs.mkdir(UPLOAD_TEMP_DIR, { recursive: true });
};

export const cleanupLocalFiles = async (files: Express.Multer.File[] = []) => {
  await Promise.all(files.map((file) => unlinkQuiet(file.path)));
};

const assertCloudinaryConfig = () => {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new ApiError(
      503,
      "Media upload is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
      "UPLOAD_NOT_CONFIGURED",
    );
  }
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
};

const uploadOne = async (
  file: Express.Multer.File,
  resourceType: "image" | "raw" | "auto" = "image",
  format?: "webp",
): Promise<UploadedAsset> => {
  const result = await cloudinary.uploader.upload(file.path, {
    folder: env.CLOUDINARY_FOLDER,
    resource_type: resourceType,
    use_filename: true,
    unique_filename: true,
    overwrite: false,
    ...(format ? { format } : {}),
  });
  await unlinkQuiet(file.path);
  return {
    url: result.secure_url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    format: result.format,
    bytes: result.bytes,
    originalName: file.originalname,
  };
};

export const uploadImageQueue = async (
  files: Express.Multer.File[],
  format?: "webp",
): Promise<UploadedAsset[]> => {
  if (!files.length) {
    throw new ApiError(400, "No files uploaded", "NO_FILES");
  }

  assertCloudinaryConfig();
  await ensureTempUploadDir();

  const queue = new PQueue({
    concurrency: env.UPLOAD_CONCURRENCY,
    autoStart: true,
  });
  try {
    const uploaded = await Promise.all(
      files.map((file) =>
        queue.add(async () => {
          return uploadOne(file, "image", format);
        }),
      ),
    );
    if (uploaded.some((asset) => !asset)) {
      throw new Error("Image upload did not complete");
    }
    return uploaded as UploadedAsset[];
  } catch (error) {
    await cleanupLocalFiles(files);
    logger.error(
      `Cloudinary queue upload failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    throw new ApiError(
      502,
      error instanceof Error ? error.message : "Cloudinary upload failed",
      "CLOUDINARY_UPLOAD_FAILED",
    );
  }
};

export const uploadDesignQueue = async (
  files: Express.Multer.File[],
): Promise<UploadedAsset[]> => {
  if (!files.length) {
    throw new ApiError(400, "No files uploaded", "NO_FILES");
  }

  assertCloudinaryConfig();
  await ensureTempUploadDir();

  const queue = new PQueue({
    concurrency: env.UPLOAD_CONCURRENCY,
    autoStart: true,
  });
  const uploaded: UploadedAsset[] = [];

  try {
    await Promise.all(
      files.map((file) =>
        queue.add(async () => {
          const isPdf = file.mimetype === "application/pdf";
          const asset = await uploadOne(file, isPdf ? "raw" : "image");
          uploaded.push(asset);
          return asset;
        }),
      ),
    );
    return uploaded;
  } catch (error) {
    await cleanupLocalFiles(files);
    logger.error(
      `Cloudinary design upload failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    throw new ApiError(
      502,
      error instanceof Error ? error.message : "Cloudinary upload failed",
      "CLOUDINARY_UPLOAD_FAILED",
    );
  }
};

export const publicIdFromCloudinaryUrl = (value: string): string | null => {
  try {
    const parsed = new URL(value.trim());
    if (!parsed.hostname.includes("cloudinary.com")) return null;
    if (env.CLOUDINARY_CLOUD_NAME) {
      const pathCloud = parsed.pathname.split("/").filter(Boolean)[0];
      const hostHasCloud = parsed.hostname.includes(env.CLOUDINARY_CLOUD_NAME);
      if (pathCloud !== env.CLOUDINARY_CLOUD_NAME && !hostHasCloud) {
        return null;
      }
    }
    const parts = parsed.pathname.split("/").filter(Boolean);
    const uploadIndex = parts.findIndex((part) => part === "upload");
    if (uploadIndex === -1) return null;
    let rest = parts.slice(uploadIndex + 1);
    while (
      rest.length &&
      (rest[0].includes(",") || /^v\d+$/.test(rest[0]) || rest[0].startsWith("s--"))
    ) {
      rest = rest.slice(1);
    }
    if (!rest.length) return null;
    return decodeURIComponent(rest.join("/").replace(/\.[a-z0-9]+$/i, ""));
  } catch {
    return null;
  }
};

const isOwnedPublicId = (publicId: string) => {
  const folder = env.CLOUDINARY_FOLDER?.trim();
  if (!folder) return true;
  return publicId === folder || publicId.startsWith(`${folder}/`);
};

const urlFromUnknown = (value: unknown): string[] => {
  if (typeof value === "string" && value.trim()) return [value.trim()];
  if (Array.isArray(value)) return value.flatMap(urlFromUnknown);
  if (value && typeof value === "object" && "url" in value) {
    return urlFromUnknown((value as { url?: unknown }).url);
  }
  return [];
};

export const mediaUrlsFromProduct = (product?: {
  images?: unknown;
  variants?: Array<{ images?: unknown }>;
  colorGalleries?: Array<{ images?: unknown }>;
} | null): string[] => {
  if (!product) return [];
  return [
    ...urlFromUnknown(product.images),
    ...(product.variants ?? []).flatMap((variant) => urlFromUnknown(variant.images)),
    ...(product.colorGalleries ?? []).flatMap((gallery) => urlFromUnknown(gallery.images)),
  ];
};

export const mediaUrlsFromTemplate = (template?: {
  previewImage?: string | null;
  designFiles?: Array<{ url?: string | null }>;
} | null): string[] => {
  if (!template) return [];
  return [
    ...urlFromUnknown(template.previewImage),
    ...(template.designFiles ?? []).flatMap((file) => urlFromUnknown(file.url)),
  ];
};

const destroyOne = async (publicId: string) => {
  for (const resourceType of ["image", "raw", "video"] as const) {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      invalidate: true,
    });
    if (result.result === "ok" || result.result === "deleted") {
      return { publicId, result: result.result as string, resourceType };
    }
  }
  return { publicId, result: "not_found", resourceType: null };
};

/** Deletes our own files, except those the database still uses (`inUse`). */
export const deleteCloudinaryAssets = async (input: {
  urls?: string[];
  publicIds?: string[];
}): Promise<{ deleted: string[]; skipped: string[]; inUse: string[] }> => {
  const publicIds = new Set<string>();
  const skipped: string[] = [];

  for (const publicId of input.publicIds ?? []) {
    const trimmed = publicId.trim();
    if (!trimmed || !isOwnedPublicId(trimmed)) {
      skipped.push(trimmed);
      continue;
    }
    publicIds.add(trimmed);
  }

  for (const url of input.urls ?? []) {
    const trimmed = url.trim();
    if (!trimmed) continue;
    const publicId = publicIdFromCloudinaryUrl(trimmed);
    if (!publicId || !isOwnedPublicId(publicId)) {
      skipped.push(trimmed);
      continue;
    }
    publicIds.add(publicId);
  }

  if (!publicIds.size) {
    return { deleted: [], skipped, inUse: [] };
  }

  assertCloudinaryConfig();
  const used = await mediaInUse(publicIds);

  const deleted: string[] = [];
  await Promise.all(
    [...publicIds].filter((publicId) => !used.has(publicId)).map(async (publicId) => {
      try {
        const result = await destroyOne(publicId);
        if (result.result === "ok" || result.result === "deleted") {
          deleted.push(publicId);
        } else {
          skipped.push(publicId);
        }
      } catch (error) {
        skipped.push(publicId);
        logger.warn(
          `Cloudinary destroy failed for ${publicId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }),
  );

  return { deleted, skipped, inUse: [...used] };
};

export const destroyRemovedCloudinaryUrls = async (
  previousUrls: Iterable<string | undefined | null> = [],
  nextUrls: Iterable<string | undefined | null> = [],
) => {
  const next = new Set(
    [...nextUrls].map((url) => url?.trim()).filter((url): url is string => Boolean(url)),
  );
  const removed = [
    ...new Set(
      [...previousUrls]
        .map((url) => url?.trim())
        .filter((url): url is string => typeof url === "string" && url.length > 0 && !next.has(url)),
    ),
  ];
  if (!removed.length) return { deleted: [], skipped: [], inUse: [] };
  try {
    return await deleteCloudinaryAssets({ urls: removed });
  } catch (error) {
    logger.warn(
      `Cloudinary cleanup failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { deleted: [], skipped: removed, inUse: [] };
  }
};

export const uploadService = {
  uploadImageQueue,
  uploadDesignQueue,
  cleanupLocalFiles,
  ensureTempUploadDir,
  deleteCloudinaryAssets,
  destroyRemovedCloudinaryUrls,
  publicIdFromCloudinaryUrl,
};
