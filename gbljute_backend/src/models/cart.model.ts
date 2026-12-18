import mongoose, { Schema, Document } from "mongoose";
import { ProductSize } from "./product.model.js";

export interface ICartItemVariant {
  sku: string;
  size: ProductSize;
  color: string;
  weight?: number;
  customization?: "blank" | "branded";
  customizationSides?: string[];
}

export interface ICartItem {
  /** Stable id of the line: a blank and a branded line of one SKU are separate lines. */
  lineId?: string;
  product: mongoose.Types.ObjectId;
  variant: ICartItemVariant;
  quantity: number;
  price: number;
}

export interface ICart extends Document {
  user: mongoose.Types.ObjectId;
  items: ICartItem[];
  lastActivity: Date;
  isAbandoned: boolean;
  abandonedRemindersSent: number;
  firstAbandonedEmailAt?: Date;
  secondAbandonedEmailAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const cartItemVariantSchema = new Schema<ICartItemVariant>(
  {
    sku: { type: String, required: true },
    size: {
      type: String,
      enum: ["S", "M", "L", "XL", "ONE"],
      required: true,
    },
    color: { type: String, required: true },
    weight: { type: Number, min: 0 },
    customization: { type: String, enum: ["blank", "branded"], default: "blank" },
    customizationSides: { type: [String], default: [] },
  },
  { _id: false },
);

const cartItemSchema = new Schema<ICartItem>(
  {
    lineId: { type: String, trim: true },
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variant: { type: cartItemVariantSchema, required: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const cartSchema = new Schema<ICart>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    items: { type: [cartItemSchema], default: [] },
    lastActivity: { type: Date, default: Date.now },
    isAbandoned: { type: Boolean, default: false },
    abandonedRemindersSent: { type: Number, default: 0, min: 0 },
    firstAbandonedEmailAt: { type: Date },
    secondAbandonedEmailAt: { type: Date },
  },
  { timestamps: true },
);

// cartSchema.index({ user: 1 }, { unique: true });
cartSchema.index({ lastActivity: 1, isAbandoned: 1 });

export const Cart = mongoose.model<ICart>("Cart", cartSchema);
