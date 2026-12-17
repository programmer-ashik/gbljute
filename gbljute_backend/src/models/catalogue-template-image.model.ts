import mongoose, { Schema, type Document } from "mongoose";

export interface ICatalogueTemplateImage extends Document {
  data: Buffer;
  contentType: "image/webp";
  createdAt: Date;
  updatedAt: Date;
}

const catalogueTemplateImageSchema = new Schema<ICatalogueTemplateImage>(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, enum: ["image/webp"], default: "image/webp" },
  },
  { timestamps: true, collection: "catalogue_template_images" },
);

export const CatalogueTemplateImage = mongoose.model<ICatalogueTemplateImage>(
  "CatalogueTemplateImage",
  catalogueTemplateImageSchema,
);
