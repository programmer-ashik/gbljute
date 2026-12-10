import mongoose, { Schema, Document } from "mongoose";

export type StockHistoryType =
  | "in"
  | "out"
  | "adjustment"
  | "sale"
  | "return";

export interface IStockHistory extends Document {
  product: mongoose.Types.ObjectId;
  sku: string;
  type: StockHistoryType;
  previousStock: number;
  newStock: number;
  quantity: number;
  reason?: string;
  performedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const stockHistorySchema = new Schema<IStockHistory>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sku: { type: String, required: true },
    type: {
      type: String,
      enum: ["in", "out", "adjustment", "sale", "return"],
      required: true,
    },
    previousStock: { type: Number, required: true, min: 0 },
    newStock: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true },
    reason: { type: String, trim: true },
    performedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

stockHistorySchema.index({ product: 1, createdAt: -1 });
stockHistorySchema.index({ sku: 1, createdAt: -1 });
stockHistorySchema.index({ type: 1, createdAt: -1 });

export const StockHistory = mongoose.model<IStockHistory>(
  "StockHistory",
  stockHistorySchema,
);
