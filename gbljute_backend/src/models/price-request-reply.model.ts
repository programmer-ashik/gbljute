import mongoose, { Schema, Document } from "mongoose";

/** One factory's answer to a price request. Every upload or manual entry is a new round. */
export interface IReplyLine {
  /** The request line's _id. */
  line: mongoose.Types.ObjectId;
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
}

export interface IPriceRequestReply extends Document {
  request: mongoose.Types.ObjectId;
  supplier: mongoose.Types.ObjectId;
  supplierName: string;
  round: number;
  source: "excel" | "manual";
  fileName?: string;
  /** The uploaded file, kept for the record. Never selected unless asked for. */
  file?: Buffer;
  warnings: string[];
  lines: IReplyLine[];
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const n = { type: Number, min: 0 };
const replyLineSchema = new Schema<IReplyLine>(
  {
    line: { type: Schema.Types.ObjectId, required: true },
    prices: { type: [new Schema({ qty: { type: Number, required: true, min: 1 }, price: { type: Number, required: true, min: 0 } }, { _id: false })], default: [] },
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
  },
  { _id: false },
);

const replySchema = new Schema<IPriceRequestReply>(
  {
    request: { type: Schema.Types.ObjectId, ref: "PriceRequest", required: true },
    supplier: { type: Schema.Types.ObjectId, ref: "Supplier", required: true },
    supplierName: { type: String, required: true, trim: true },
    round: { type: Number, required: true, min: 1 },
    source: { type: String, enum: ["excel", "manual"], required: true },
    fileName: { type: String, trim: true },
    file: { type: Buffer, select: false },
    warnings: { type: [String], default: [] },
    lines: { type: [replyLineSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

replySchema.index({ request: 1, supplier: 1, round: 1 }, { unique: true });

export const PriceRequestReply = mongoose.model<IPriceRequestReply>("PriceRequestReply", replySchema);
