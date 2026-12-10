import mongoose, { Schema, Document } from "mongoose";

export type DesignPosition = "front" | "back" | "side" | "handle";
export type DesignFileKind = "svg" | "png" | "ai" | "pdf";

export interface IDesignFile {
  url: string;
  kind: DesignFileKind;
  name?: string;
}

export interface IDesignTemplate extends Document {
  name: string;
  description?: string;
  category?: string;
  previewImage?: string;
  designFiles: IDesignFile[];
  colors: string[];
  positions: DesignPosition[];
  isActive: boolean;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const designFileSchema = new Schema<IDesignFile>(
  {
    url: { type: String, required: true },
    kind: { type: String, enum: ["svg", "png", "ai", "pdf"], required: true },
    name: { type: String, trim: true },
  },
  { _id: false },
);

const designTemplateSchema = new Schema<IDesignTemplate>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    category: { type: String, default: "", trim: true, index: true },
    previewImage: { type: String, default: "" },
    designFiles: { type: [designFileSchema], default: [] },
    colors: { type: [String], default: [] },
    positions: {
      type: [String],
      enum: ["front", "back", "side", "handle"],
      default: ["front"],
    },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

designTemplateSchema.index({ name: "text", description: "text", category: "text" });

export const DesignTemplate = mongoose.model<IDesignTemplate>(
  "DesignTemplate",
  designTemplateSchema,
);
