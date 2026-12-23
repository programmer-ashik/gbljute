import mongoose, { Schema, Document } from "mongoose";

export const PRICE_REQUEST_STATUSES = ["draft", "sent", "closed"] as const;
export type PriceRequestStatus = (typeof PRICE_REQUEST_STATUSES)[number];

/**
 * One product (or one variant) on a price request. The product facts are a snapshot taken
 * when the line was added, so the request stays as it was sent even if the product changes.
 */
export interface IPriceRequestLine {
  _id: mongoose.Types.ObjectId;
  product: mongoose.Types.ObjectId;
  /** Variant SKU, or empty for a product without variants. */
  sku?: string;
  refCode: string;
  /** Product name without our brand. */
  name: string;
  photo?: string;
  material?: string;
  sizeText?: string;
  colour?: string;
  setText?: string;
  /** Typed by staff for this request. */
  printFinish?: string;
  packing?: string;
  note?: string;
  /** The factory chosen for this line, once costs were saved. */
  chosenSupplier?: mongoose.Types.ObjectId;
  chosenSupplierName?: string;
  chosenAt?: Date;
}

export interface IPriceRequestSupplier {
  supplier: mongoose.Types.ObjectId;
  /** Name when added, so the request still reads well if the factory is renamed or deleted. */
  name: string;
  downloadedAt?: Date;
}

export interface IPriceRequest extends Document {
  number: string;
  title: string;
  status: PriceRequestStatus;
  currency: "USD";
  /** Always FOB for now; the port is where the factory delivers. */
  incoterm: "FOB";
  portName: string;
  /** Quantity tiers the factory prices, e.g. 500 / 1,000 / 5,000. */
  tiers: number[];
  deadline?: Date;
  /** Contact line printed on the file (neutral: no brand). */
  replyTo?: string;
  /** Packing used for lines without their own packing text. */
  packing?: string;
  /** General notes printed on the instructions sheet. */
  notes?: string;
  lines: IPriceRequestLine[];
  suppliers: IPriceRequestSupplier[];
  sentAt?: Date;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const lineSchema = new Schema<IPriceRequestLine>({
  product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  sku: { type: String, trim: true },
  refCode: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  photo: { type: String, trim: true },
  material: { type: String, trim: true },
  sizeText: { type: String, trim: true },
  colour: { type: String, trim: true },
  setText: { type: String, trim: true },
  printFinish: { type: String, trim: true },
  packing: { type: String, trim: true },
  note: { type: String, trim: true },
  chosenSupplier: { type: Schema.Types.ObjectId, ref: "Supplier" },
  chosenSupplierName: { type: String, trim: true },
  chosenAt: { type: Date },
});

const supplierRefSchema = new Schema<IPriceRequestSupplier>(
  {
    supplier: { type: Schema.Types.ObjectId, ref: "Supplier", required: true },
    name: { type: String, required: true, trim: true },
    downloadedAt: { type: Date },
  },
  { _id: false },
);

const priceRequestSchema = new Schema<IPriceRequest>(
  {
    number: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    status: { type: String, enum: PRICE_REQUEST_STATUSES, default: "draft", index: true },
    currency: { type: String, enum: ["USD"], default: "USD" },
    incoterm: { type: String, enum: ["FOB"], default: "FOB" },
    portName: { type: String, trim: true, default: "" },
    tiers: { type: [Number], default: () => [500, 1000, 5000] },
    deadline: { type: Date },
    replyTo: { type: String, trim: true },
    packing: { type: String, trim: true },
    notes: { type: String, trim: true },
    lines: { type: [lineSchema], default: [] },
    suppliers: { type: [supplierRefSchema], default: [] },
    sentAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

priceRequestSchema.index({ createdAt: -1 });
priceRequestSchema.index({ "suppliers.supplier": 1 });

export const PriceRequest = mongoose.model<IPriceRequest>("PriceRequest", priceRequestSchema);
