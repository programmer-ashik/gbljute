import mongoose, { Schema, Document } from "mongoose";

/** A factory we buy from. Purchase-side data: never shown to buyers or on the website. */
export interface ISupplier extends Document {
  name: string;
  contactName?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  country: string;
  /** Categories the factory makes. */
  categories: mongoose.Types.ObjectId[];
  notes?: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const supplierSchema = new Schema<ISupplier>(
  {
    name: { type: String, required: true, trim: true },
    contactName: { type: String, trim: true },
    phone: { type: String, trim: true },
    whatsapp: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String, trim: true },
    country: { type: String, trim: true, default: "Bangladesh" },
    categories: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    notes: { type: String, trim: true },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const Supplier = mongoose.model<ISupplier>("Supplier", supplierSchema);
