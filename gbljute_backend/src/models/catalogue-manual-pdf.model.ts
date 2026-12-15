import mongoose, { Schema, type Document } from "mongoose";

export interface ICatalogueManualPdf extends Document {
  scope: string;
  categorySlug?: string;
  filename: string;
  data: Buffer;
  contentType: "application/pdf";
  createdAt: Date;
  updatedAt: Date;
}

const catalogueManualPdfSchema = new Schema<ICatalogueManualPdf>(
  {
    scope: { type: String, required: true, unique: true, trim: true },
    categorySlug: { type: String, trim: true, lowercase: true },
    filename: { type: String, required: true, trim: true },
    data: { type: Buffer, required: true },
    contentType: { type: String, enum: ["application/pdf"], default: "application/pdf" },
  },
  { timestamps: true, collection: "catalogue_manual_pdfs" },
);

export const CatalogueManualPdf = mongoose.model<ICatalogueManualPdf>(
  "CatalogueManualPdf",
  catalogueManualPdfSchema,
);
