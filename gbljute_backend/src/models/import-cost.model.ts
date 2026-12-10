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
    vatRate: { type: Number, default: 21, min: 0, max: 100 },
    customsDutyRates: { type: [dutySchema], default: [] },
    insurancePercentage: { type: Number, default: 0.5, min: 0 },
    handlingFee: { type: Number, default: 150, min: 0 },
    documentationFee: { type: Number, default: 80, min: 0 },
    agentCommission: { type: Number, default: 0, min: 0 },
    seaFreightTwenty: { type: Number, default: 1800, min: 0 },
    seaFreightForty: { type: Number, default: 2800, min: 0 },
    airFreightPerCbm: { type: Number, default: 350, min: 0 },
    railFreightPerCbm: { type: Number, default: 90, min: 0 },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const ImportCostConfig = mongoose.model<IImportCostConfig>(
  "ImportCostConfig",
  importCostSchema,
);

export const DEFAULT_HS_CODES: IDutyRate[] = [
  { hsCode: "530310", dutyPercentage: 0, description: "Jute and other textile bast fibres, raw or retted" },
  { hsCode: "530710", dutyPercentage: 4, description: "Yarn of jute or of other textile bast fibres" },
  { hsCode: "531010", dutyPercentage: 8, description: "Woven fabrics of jute or of other textile bast fibres" },
  { hsCode: "630510", dutyPercentage: 12, description: "Sacks and bags, of jute or of other textile bast fibres" },
  { hsCode: "460219", dutyPercentage: 4.7, description: "Basketwork, wickerwork of vegetable materials" },
];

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
  vatRate: 21,
  customsDutyRates: DEFAULT_HS_CODES,
  insurancePercentage: 0.5,
  handlingFee: 150,
  documentationFee: 80,
  agentCommission: 0,
  seaFreightTwenty: 1800,
  seaFreightForty: 2800,
  airFreightPerCbm: 350,
  railFreightPerCbm: 90,
});
