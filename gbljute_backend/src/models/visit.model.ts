import mongoose, { Schema, Document } from "mongoose";
import { PreferredLanguage } from "./user.model.js";

export interface IVisit extends Document {
  visitorId: string;
  user?: mongoose.Types.ObjectId;
  path: string;
  method: string;
  language: PreferredLanguage;
  userAgent?: string;
  createdAt: Date;
}

const visitSchema = new Schema<IVisit>(
  {
    visitorId: { type: String, required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: "User" },
    path: { type: String, required: true },
    method: { type: String, required: true },
    language: { type: String, enum: ["en", "es", "nl", "de", "ar"], default: "en" },
    userAgent: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

visitSchema.index({ visitorId: 1, createdAt: -1 });
visitSchema.index({ createdAt: -1 });

export const Visit = mongoose.model<IVisit>("Visit", visitSchema);
