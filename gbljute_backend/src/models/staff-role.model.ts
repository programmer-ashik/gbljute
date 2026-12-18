import mongoose, { Schema, Document } from "mongoose";
import { ALL_PERMISSIONS, type Permission } from "../constants/permissions.js";

export interface IStaffRole extends Document {
  name: string;
  description?: string;
  permissions: Permission[];
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const staffRoleSchema = new Schema<IStaffRole>(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 300 },
    permissions: { type: [String], enum: ALL_PERMISSIONS, default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

staffRoleSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export const StaffRole = mongoose.model<IStaffRole>("StaffRole", staffRoleSchema);
