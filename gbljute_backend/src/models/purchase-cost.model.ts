import mongoose, { Schema, Document } from "mongoose";

/**
 * What we pay a factory for a product (or one variant), from a price request reply.
 * Kept apart from the product on purpose: product data is sent to the website,
 * purchase costs must never be.
 */
export interface IPurchaseCost extends Document {
  product: mongoose.Types.ObjectId;
  sku?: string;
  refCode: string;
  name: string;
  supplier: mongoose.Types.ObjectId;
  supplierName: string;
  request: mongoose.Types.ObjectId;
  requestNumber: string;
  reply: mongoose.Types.ObjectId;
  round: number;
  currency: "USD";
  incoterm: "FOB";
  portName: string;
  prices: Array<{ qty: number; price: number }>;
  moq?: number;
  leadTimeDays?: number;
  samplePrice?: number;
  sampleDays?: number;
  pcsPerCarton?: number;
  cartonLengthCm?: number;
  cartonWidthCm?: number;
  cartonHeightCm?: number;
  cartonGrossKg?: number;
  monthlyCapacity?: number;
  validUntil?: Date;
  remarks?: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const n = { type: Number, min: 0 };
const costSchema = new Schema<IPurchaseCost>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sku: { type: String, trim: true },
    refCode: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    supplier: { type: Schema.Types.ObjectId, ref: "Supplier", required: true },
    supplierName: { type: String, required: true, trim: true },
    request: { type: Schema.Types.ObjectId, ref: "PriceRequest", required: true },
    requestNumber: { type: String, required: true, trim: true },
    reply: { type: Schema.Types.ObjectId, ref: "PriceRequestReply", required: true },
    round: { type: Number, required: true },
    currency: { type: String, enum: ["USD"], default: "USD" },
    incoterm: { type: String, enum: ["FOB"], default: "FOB" },
    portName: { type: String, trim: true, default: "" },
    prices: { type: [new Schema({ qty: { type: Number, required: true }, price: { type: Number, required: true } }, { _id: false })], default: [] },
    moq: n,
    leadTimeDays: n,
    samplePrice: n,
    sampleDays: n,
    pcsPerCarton: n,
    cartonLengthCm: n,
    cartonWidthCm: n,
    cartonHeightCm: n,
    cartonGrossKg: n,
    monthlyCapacity: n,
    validUntil: { type: Date },
    remarks: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

costSchema.index({ product: 1, createdAt: -1 });
costSchema.index({ request: 1 });

export const PurchaseCost = mongoose.model<IPurchaseCost>("PurchaseCost", costSchema);
