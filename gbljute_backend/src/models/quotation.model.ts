import type { CustomSpec } from "../utils/customization.js";
import mongoose, { Schema, Document } from "mongoose";
import type { ImportCostMode } from "./settings.model.js";
import type { ContainerPlan } from "../utils/port-charges.js";
import { PORT_CHARGE_BASES, type PortChargeBasis } from "./port.model.js";

export type UnitType = "piece" | "set" | "dozen";
import { QUOTATION_STATUSES, SAMPLE_STATUSES, type QuotationStatus, type SampleStatus } from "../utils/quotation-workflow.js";
export type { QuotationStatus } from "../utils/quotation-workflow.js";

type Lang = "en" | "es" | "nl" | "de" | "ar";

/** One negotiation round. Staff rounds carry prices; buyer rounds carry target prices. */
export interface IQuoteVersionLine {
  lineId: string;
  quantity: number;
  /** Staff round: the unit price offered. */
  unitPrice?: number | null;
  /** Buyer round: the unit price the buyer asks for. */
  targetPrice?: number | null;
}

export interface IQuoteVersion {
  number: number;
  by: "staff" | "buyer";
  status: "open" | "countered" | "superseded" | "accepted";
  lines: IQuoteVersionLine[];
  subtotal?: number;
  total?: number;
  currency?: "USD" | "EUR";
  validUntil?: Date | null;
  /** Staff round: terms in the team's own words. */
  terms?: { payment?: string; leadTime?: string; other?: string };
  note?: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
}

export interface IQuotationProof {
  _id?: mongoose.Types.ObjectId;
  lineId: string;
  version: number;
  file: { url: string; name?: string };
  note?: string;
  status: "pending" | "approved" | "changes-requested";
  uploadedBy?: mongoose.Types.ObjectId;
  uploadedAt: Date;
  decidedAt?: Date;
  decisionNote?: string;
}

export interface IQuotationSample {
  _id?: mongoose.Types.ObjectId;
  lines: Array<{ lineId: string; quantity: number }>;
  note?: string;
  status: SampleStatus;
  /** Set by staff; null when the team marks the sample free. */
  charge?: number | null;
  courierCost?: number | null;
  free?: boolean;
  carrier?: string;
  trackingNumber?: string;
  feedback?: string;
  approved?: boolean | null;
  requestedAt: Date;
  updatedAt?: Date;
}

export interface IQuotationActivity {
  at: Date;
  by: "buyer" | "staff" | "system";
  type: string;
  userId?: mongoose.Types.ObjectId;
  detail?: string;
}

export interface IQuotationClient {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  address?: string;
  taxId?: string;
}

export interface IQuotationItemVariant {
  sku?: string;
  size?: string;
  color?: string;
  weight?: number;
  customization?: "blank" | "branded";
  customizationSides?: string[];
}

/** How a line got its unit price. */
export type QuotationPriceSource = "system" | "estimate" | "on-request" | "staff";

export interface IQuotationItem {
  /** Stable id of the line, so two set-ups of one product never overwrite each other. */
  lineId?: string;
  product: mongoose.Types.ObjectId;
  name: string;
  itemCode?: string;
  image?: string;
  materials?: string;
  itemSize?: string;
  unitsPerCtn?: number;
  fortyHqCapacity?: number;
  quantity: number;
  unitType: UnitType;
  unitPrice: number;
  lineTotal: number;
  cbmPerUnit: number;
  lineCbm: number;
  notes?: string;
  /** Product configuration (variant and customization) the buyer chose. */
  variant?: IQuotationItemVariant;
  /** Set contents at the time of the quotation, e.g. "Set of 3: 1 × Large 40 × 40 × 35 cm, …". */
  setSummary?: string;
  customDesign?: {
    template?: mongoose.Types.ObjectId;
    previewUrl?: string;
    colors?: string[];
    position?: string;
  };
  /** The buyer's customization, checked against the product and stored with label snapshots. */
  customSpec?: CustomSpec;
  /** Modules the buyer used (badges for staff). */
  customizedModules?: string[];
  /** Unit price from the admin's rules, or null when the line needs a price from the team. */
  systemEstimate?: number | null;
  priceSource?: QuotationPriceSource;
  /** Carton the buyer chose, as the product offered it at the time. */
  carton?: IQuotationCarton;
  cartons?: number;
  lineWeightKg?: number;
}

export interface IQuotationCarton {
  key: string;
  label?: { en?: string; es?: string; nl?: string; de?: string; ar?: string };
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  pcsPerCarton: number;
  grossWeightKg?: number;
}

export interface IQuotationLoadingPort {
  portId?: mongoose.Types.ObjectId | string;
  name: string;
  code?: string;
  city?: string;
  country: string;
  currency?: "EUR" | "USD";
  /** USD per EUR used when the port's charges were converted into the quotation currency. */
  fxUsdPerEur?: number;
}

export interface IQuotationPortCharge {
  label: unknown;
  basis: PortChargeBasis;
  rate: number;
  quantity: number;
  total: number;
}

export interface ICostBreakdown {
  subtotal: number;
  shippingCost: number;
  insuranceCost: number;
  customsDuty: number;
  vatAmount: number;
  handlingFees: number;
  agentCommission: number;
  totalCost: number;
}

export interface IShippingDetails {
  method: "sea" | "air" | "rail";
  containerType?: "twentyFoot" | "fortyFoot";
  totalCBM: number;
  boxesRequired?: number;
  estimatedDelivery?: string;
}

export interface IQuotation extends Document {
  quotationNumber: string;
  client: IQuotationClient;
  items: IQuotationItem[];
  subtotal: number;
  totalCbm: number;
  total: number;
  costBreakdown?: ICostBreakdown;
  shippingDetails?: IShippingDetails;
  /** Buyer's site language, for emails. */
  language?: Lang;
  versions: IQuoteVersion[];
  acceptedVersion?: number | null;
  acceptedAt?: Date | null;
  proofs: IQuotationProof[];
  samples: IQuotationSample[];
  activity: IQuotationActivity[];
  unreadForStaff: number;
  unreadForBuyer: number;
  lastMessageAt?: Date | null;
  lastMessageEmail?: { buyer?: Date | null; staff?: Date | null };
  /** Which cost rule built the total: buyer-entered costs, or the admin's reviewed rates. */
  importCostMode?: ImportCostMode;
  loadingPort?: IQuotationLoadingPort | null;
  containerPlan?: ContainerPlan | null;
  portCharges?: IQuotationPortCharge[];
  portChargesTotal?: number;
  currency: "USD" | "EUR";
  notes?: string;
  status: QuotationStatus;
  validUntil?: Date;
  pdfUrl?: string;
  designFiles: Array<{ url: string; name?: string }>;
  buyerAccountId?: mongoose.Types.ObjectId | null;
  createdBy?: mongoose.Types.ObjectId;
  reviewedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const clientSchema = new Schema<IQuotationClient>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    company: { type: String, trim: true },
    address: { type: String, trim: true },
    taxId: { type: String, trim: true },
  },
  { _id: false },
);

const itemSchema = new Schema<IQuotationItem>(
  {
    lineId: { type: String, trim: true },
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    itemCode: { type: String, trim: true },
    image: { type: String, trim: true },
    materials: { type: String, trim: true },
    itemSize: { type: String, trim: true },
    unitsPerCtn: { type: Number, min: 0 },
    fortyHqCapacity: { type: Number, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    unitType: { type: String, enum: ["piece", "set", "dozen"], default: "piece" },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    cbmPerUnit: { type: Number, default: 0, min: 0 },
    lineCbm: { type: Number, default: 0, min: 0 },
    notes: { type: String, trim: true },
    setSummary: { type: String, trim: true },
    variant: {
      type: new Schema<IQuotationItemVariant>(
        {
          sku: { type: String, trim: true },
          size: { type: String, trim: true },
          color: { type: String, trim: true },
          weight: { type: Number, min: 0 },
          customization: { type: String, enum: ["blank", "branded"] },
          customizationSides: [{ type: String }],
        },
        { _id: false },
      ),
      default: undefined,
    },
    customDesign: {
      template: { type: Schema.Types.ObjectId, ref: "DesignTemplate" },
      previewUrl: { type: String },
      colors: [{ type: String }],
      position: { type: String },
    },
    customSpec: { type: Schema.Types.Mixed, default: undefined },
    customizedModules: { type: [String], default: undefined },
    systemEstimate: { type: Number, default: undefined, min: 0 },
    // No default: lines saved before this field existed keep their price as it was.
    priceSource: { type: String, enum: ["system", "estimate", "on-request", "staff"] },
    carton: {
      type: new Schema<IQuotationCarton>(
        {
          key: { type: String, required: true, trim: true },
          label: { type: Schema.Types.Mixed },
          lengthCm: { type: Number, min: 0 },
          widthCm: { type: Number, min: 0 },
          heightCm: { type: Number, min: 0 },
          pcsPerCarton: { type: Number, min: 0 },
          grossWeightKg: { type: Number, min: 0 },
        },
        { _id: false },
      ),
      default: undefined,
    },
    cartons: { type: Number, min: 0 },
    lineWeightKg: { type: Number, min: 0 },
  },
  { _id: false },
);

const versionSchema = new Schema<IQuoteVersion>(
  {
    number: { type: Number, required: true, min: 1 },
    by: { type: String, enum: ["staff", "buyer"], required: true },
    status: { type: String, enum: ["open", "countered", "superseded", "accepted"], default: "open" },
    lines: {
      type: [
        new Schema<IQuoteVersionLine>(
          {
            lineId: { type: String, required: true },
            quantity: { type: Number, required: true, min: 1 },
            unitPrice: { type: Number, default: null, min: 0 },
            targetPrice: { type: Number, default: null, min: 0 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    subtotal: { type: Number, min: 0 },
    total: { type: Number, min: 0 },
    currency: { type: String, enum: ["USD", "EUR"] },
    validUntil: { type: Date, default: null },
    terms: {
      payment: { type: String, trim: true },
      leadTime: { type: String, trim: true },
      other: { type: String, trim: true },
    },
    note: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const fileSchema = new Schema({ url: { type: String, required: true }, name: { type: String, trim: true } }, { _id: false });

const proofSchema = new Schema<IQuotationProof>({
  lineId: { type: String, required: true },
  version: { type: Number, required: true, min: 1 },
  file: { type: fileSchema, required: true },
  note: { type: String, trim: true },
  status: { type: String, enum: ["pending", "approved", "changes-requested"], default: "pending" },
  uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
  uploadedAt: { type: Date, default: () => new Date() },
  decidedAt: { type: Date },
  decisionNote: { type: String, trim: true },
});

const sampleSchema = new Schema<IQuotationSample>({
  lines: {
    type: [new Schema({ lineId: { type: String, required: true }, quantity: { type: Number, required: true, min: 1 } }, { _id: false })],
    default: [],
  },
  note: { type: String, trim: true },
  status: { type: String, enum: SAMPLE_STATUSES as unknown as string[], default: "requested" },
  charge: { type: Number, default: null, min: 0 },
  courierCost: { type: Number, default: null, min: 0 },
  free: { type: Boolean, default: false },
  carrier: { type: String, trim: true },
  trackingNumber: { type: String, trim: true },
  feedback: { type: String, trim: true },
  approved: { type: Boolean, default: null },
  requestedAt: { type: Date, default: () => new Date() },
  updatedAt: { type: Date },
});

const activitySchema = new Schema<IQuotationActivity>(
  {
    at: { type: Date, default: () => new Date() },
    by: { type: String, enum: ["buyer", "staff", "system"], required: true },
    type: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    detail: { type: String, trim: true },
  },
  { _id: false },
);

const quotationSchema = new Schema<IQuotation>(
  {
    quotationNumber: { type: String, required: true, unique: true, index: true },
    client: { type: clientSchema, required: true },
    items: { type: [itemSchema], default: [] },
    subtotal: { type: Number, default: 0, min: 0 },
    totalCbm: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
    currency: { type: String, enum: ["USD", "EUR"], default: "EUR" },
    costBreakdown: {
      subtotal: { type: Number, default: 0 },
      shippingCost: { type: Number, default: 0 },
      insuranceCost: { type: Number, default: 0 },
      customsDuty: { type: Number, default: 0 },
      vatAmount: { type: Number, default: 0 },
      handlingFees: { type: Number, default: 0 },
      agentCommission: { type: Number, default: 0 },
      totalCost: { type: Number, default: 0 },
    },
    shippingDetails: {
      method: { type: String, enum: ["sea", "air", "rail"], default: "sea" },
      containerType: { type: String, enum: ["twentyFoot", "fortyFoot"] },
      totalCBM: { type: Number, default: 0 },
      boxesRequired: { type: Number, default: 0 },
      estimatedDelivery: { type: String, trim: true },
    },
    importCostMode: { type: String, enum: ["buyer", "admin-rates"] },
    loadingPort: {
      type: new Schema<IQuotationLoadingPort>(
        {
          portId: { type: Schema.Types.ObjectId, ref: "Port" },
          name: { type: String, trim: true },
          code: { type: String, trim: true },
          city: { type: String, trim: true },
          country: { type: String, trim: true },
          currency: { type: String, enum: ["EUR", "USD"] },
          fxUsdPerEur: { type: Number, min: 0 },
        },
        { _id: false },
      ),
      default: undefined,
    },
    containerPlan: {
      type: new Schema<ContainerPlan>(
        {
          type: { type: String, enum: ["lcl", "twentyFoot", "fortyFoot", "fortyHighCube"], required: true },
          count: { type: Number, min: 1, max: 50, default: 1 },
        },
        { _id: false },
      ),
      default: undefined,
    },
    portCharges: {
      type: [
        new Schema<IQuotationPortCharge>(
          {
            label: { type: Schema.Types.Mixed },
            basis: { type: String, enum: PORT_CHARGE_BASES },
            rate: { type: Number, min: 0 },
            quantity: { type: Number, min: 0 },
            total: { type: Number, min: 0 },
          },
          { _id: false },
        ),
      ],
      default: undefined,
    },
    portChargesTotal: { type: Number, min: 0 },
    language: { type: String, enum: ["en", "es", "nl", "de", "ar"], default: "en" },
    versions: { type: [versionSchema], default: [] },
    acceptedVersion: { type: Number, default: null },
    acceptedAt: { type: Date, default: null },
    proofs: { type: [proofSchema], default: [] },
    samples: { type: [sampleSchema], default: [] },
    activity: { type: [activitySchema], default: [] },
    unreadForStaff: { type: Number, default: 0, min: 0 },
    unreadForBuyer: { type: Number, default: 0, min: 0 },
    lastMessageAt: { type: Date, default: null },
    lastMessageEmail: {
      buyer: { type: Date, default: null },
      staff: { type: Date, default: null },
    },
    notes: { type: String, trim: true },
    designFiles: {
      type: [
        {
          url: { type: String, required: true },
          name: { type: String, trim: true },
        },
      ],
      default: [],
    },
    status: {
      type: String,
      enum: QUOTATION_STATUSES as unknown as string[],
      default: "new",
      index: true,
    },
    validUntil: { type: Date },
    pdfUrl: { type: String },
    buyerAccountId: { type: Schema.Types.ObjectId, ref: "User" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, optimisticConcurrency: true },
);

quotationSchema.index({ "client.email": 1, createdAt: -1 });
quotationSchema.index({ status: 1, createdAt: -1 });
quotationSchema.index({ unreadForStaff: 1, lastMessageAt: -1 });

export const Quotation = mongoose.model<IQuotation>("Quotation", quotationSchema);
