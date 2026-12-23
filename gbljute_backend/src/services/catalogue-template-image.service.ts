import { CatalogueTemplateImage } from "../models/catalogue-template-image.model.js";
import { isWebpImageBuffer } from "../utils/catalogue-template-image.js";
import { ApiError } from "../utils/api-error.js";

export const MAX_TEMPLATE_IMAGE_BYTES = 3 * 1024 * 1024;

export const storeCatalogueTemplateImage = async (data: Buffer) => {
  if (!isWebpImageBuffer(data)) {
    throw new ApiError(415, "Template images must be encoded as WebP", "INVALID_IMAGE_FORMAT");
  }
  if (data.length > MAX_TEMPLATE_IMAGE_BYTES) {
    throw new ApiError(413, "Converted WebP image must be 3 MB or smaller", "IMAGE_TOO_LARGE");
  }

  const image = await CatalogueTemplateImage.create({
    data,
    contentType: "image/webp",
  });

  return {
    id: String(image._id),
    url: `/api/v1/catalogue/template-images/${image._id}`,
    bytes: data.length,
  };
};

export const readCatalogueTemplateImage = async (id: string) => {
  const image = await CatalogueTemplateImage.findById(id).select("data").exec();
  if (!image) return null;
  if (!Buffer.isBuffer(image.data)) {
    throw new ApiError(500, "Stored template image data is unreadable", "INVALID_STORED_IMAGE");
  }

  const data = Buffer.from(image.data);
  if (!isWebpImageBuffer(data)) {
    throw new ApiError(500, "Stored template image is not valid WebP", "INVALID_STORED_IMAGE");
  }
  return { data };
};
