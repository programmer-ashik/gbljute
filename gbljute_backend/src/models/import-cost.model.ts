import mongoose, { Schema, Document } from "mongoose";
import { DEFAULT_CONTAINER_CONFIG } from "../utils/container.js";

export interface IDutyRate {
  hsCode: string;
  dutyPercentage: number;
  description?: string;
}

export interface IImportCostConfig extends Document {
  key: string;
  containerTypes: {
    twentyFoot: { length: number; width: number; height: number; cbm: number };
    fortyFoot: { length: number; width: number; height: number; cbm: number };
  };
  freeSpacePercentage: number;
  defaultCurrency: "USD" | "EUR";
  vatRate: number;
  customsDutyRates: IDutyRate[];
  insurancePercentage: number;
  handlingFee: number;
  documentationFee: number;
  agentCommission: number;
  seaFreightTwenty: number;
  seaFreightForty: number;
  airFreightPerCbm: number;
  railFreightPerCbm: number;
  /** When an admin last saved the rates. Rates are only used once reviewed. */
  ratesReviewedAt?: Date | null;
  ratesReviewedBy?: mongoose.Types.ObjectId | null;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const dimsCbmSchema = new Schema(
  {
    length: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    cbm: { type: Number, required: true },
  },
  { _id: false },
);

const dutySchema = new Schema<IDutyRate>(
  {
    hsCode: { type: String, required: true, trim: true, uppercase: true },
    dutyPercentage: { type: Number, required: true, min: 0, max: 100 },
    description: { type: String, trim: true, default: "" },
  },
  { _id: false },
);

const importCostSchema = new Schema<IImportCostConfig>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    containerTypes: {
      twentyFoot: { type: dimsCbmSchema, required: true },
      fortyFoot: { type: dimsCbmSchema, required: true },
    },
    freeSpacePercentage: { type: Number, default: 20, min: 0, max: 90 },
    defaultCurrency: { type: String, enum: ["USD", "EUR"], default: "EUR" },
    vatRate: { type: Number, default: 0, min: 0, max: 100 },
    customsDutyRates: { type: [dutySchema], default: [] },
    insurancePercentage: { type: Number, default: 0, min: 0 },
    handlingFee: { type: Number, default: 0, min: 0 },
    documentationFee: { type: Number, default: 0, min: 0 },
    agentCommission: { type: Number, default: 0, min: 0 },
    seaFreightTwenty: { type: Number, default: 0, min: 0 },
    seaFreightForty: { type: Number, default: 0, min: 0 },
    airFreightPerCbm: { type: Number, default: 0, min: 0 },
    railFreightPerCbm: { type: Number, default: 0, min: 0 },
    ratesReviewedAt: { type: Date, default: null },
    ratesReviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const ImportCostConfig = mongoose.model<IImportCostConfig>(
  "ImportCostConfig",
  importCostSchema,
);

/** New installs start with an empty duty table: duty rates come from the admin, never from code. */
export const DEFAULT_HS_CODES: IDutyRate[] = [];

const cbmOf = (d: { length: number; width: number; height: number }) =>
  Number(((d.length * d.width * d.height) / 1_000_000).toFixed(4));

export const defaultImportCostConfig = () => ({
  key: "default",
  containerTypes: {
    twentyFoot: {
      ...DEFAULT_CONTAINER_CONFIG.twentyFoot,
      cbm: cbmOf(DEFAULT_CONTAINER_CONFIG.twentyFoot),
    },
    fortyFoot: {
      ...DEFAULT_CONTAINER_CONFIG.fortyFoot,
      cbm: cbmOf(DEFAULT_CONTAINER_CONFIG.fortyFoot),
    },
  },
  freeSpacePercentage: 20,
  defaultCurrency: "EUR" as const,
  // No rates are assumed: the admin enters and reviews real figures on the Import cost page.
  vatRate: 0,
  customsDutyRates: DEFAULT_HS_CODES,
  insurancePercentage: 0,
  handlingFee: 0,
  documentationFee: 0,
  agentCommission: 0,
  seaFreightTwenty: 0,
  seaFreightForty: 0,
  airFreightPerCbm: 0,
  railFreightPerCbm: 0,
  ratesReviewedAt: null,
});
