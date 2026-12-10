import mongoose, { Schema, Document } from "mongoose";
import { SUPPORTED_LOCALES, type SupportedLocale } from "../constants/locales.js";

export const CATALOG_EVENT_TYPES = [
  "catalog_view",
  "category_view",
  "product_view",
  "compare",
  "book_open",
  "pdf_download",
  "spec_download",
  "boq_add",
] as const;

export type CatalogEventType = (typeof CATALOG_EVENT_TYPES)[number];

export interface ICatalogEvent extends Document {
  type: CatalogEventType;
  /** QR campaign code from `?qr=` */
  qr?: string;
  /** Marketer code from `?mkt=` */
  mkt?: string;
  /** Category slug the buyer was looking at */
  category?: string;
  product?: mongoose.Types.ObjectId;
  visitorId: string;
  language: SupportedLocale;
  createdAt: Date;
}

const catalogEventSchema = new Schema<ICatalogEvent>(
  {
    type: { type: String, enum: CATALOG_EVENT_TYPES, required: true },
    qr: { type: String, trim: true, maxlength: 60 },
    mkt: { type: String, trim: true, maxlength: 60 },
    category: { type: String, trim: true, lowercase: true, maxlength: 200 },
    product: { type: Schema.Types.ObjectId, ref: "Product" },
    visitorId: { type: String, required: true },
    language: { type: String, enum: SUPPORTED_LOCALES, default: "en" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

catalogEventSchema.index({ qr: 1, createdAt: -1 });
catalogEventSchema.index({ mkt: 1, createdAt: -1 });
catalogEventSchema.index({ category: 1, type: 1, createdAt: -1 });
catalogEventSchema.index({ product: 1, type: 1 });
catalogEventSchema.index({ createdAt: -1 });

export const CatalogEvent = mongoose.model<ICatalogEvent>(
  "CatalogEvent",
  catalogEventSchema,
);
