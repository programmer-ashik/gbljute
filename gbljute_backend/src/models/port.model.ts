import mongoose, { Schema, Document } from "mongoose";

/** How a port charge is counted. */
export const PORT_CHARGE_BASES = ["shipment", "cbm", "carton", "twentyFoot", "fortyFoot", "fortyHighCube"] as const;
export type PortChargeBasis = (typeof PORT_CHARGE_BASES)[number];

type Label = { en: string; es?: string; nl?: string; de?: string; ar?: string };

export interface IPortCharge {
  label: Label;
  basis: PortChargeBasis;
  /** Amount per basis unit, in the port's currency. */
  amount: number;
}

export interface IPort extends Document {
  name: string;
  /** UN/LOCODE, for example BDCGP. Optional. */
  code?: string;
  city?: string;
  country: string;
  currency: "EUR" | "USD";
  charges: IPortCharge[];
  /** Shown to buyers under the port name. */
  note?: Label;
  active: boolean;
  isDefault: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const labelSchema = {
  en: { type: String, required: true, trim: true },
  es: { type: String, trim: true, default: "" },
  nl: { type: String, trim: true, default: "" },
  de: { type: String, trim: true, default: "" },
  ar: { type: String, trim: true, default: "" },
};

const chargeSchema = new Schema<IPortCharge>(
  {
    label: labelSchema,
    basis: { type: String, enum: PORT_CHARGE_BASES, required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const portSchema = new Schema<IPort>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true, uppercase: true },
    city: { type: String, trim: true },
    country: { type: String, required: true, trim: true },
    currency: { type: String, enum: ["EUR", "USD"], default: "EUR" },
    charges: { type: [chargeSchema], default: [] },
    note: {
      en: { type: String, trim: true, default: "" },
      es: { type: String, trim: true, default: "" },
      nl: { type: String, trim: true, default: "" },
      de: { type: String, trim: true, default: "" },
      ar: { type: String, trim: true, default: "" },
    },
    active: { type: Boolean, default: true, index: true },
    isDefault: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

portSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: "string", $gt: "" } } });

export const Port = mongoose.model<IPort>("Port", portSchema);
