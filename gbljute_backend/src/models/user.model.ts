import bcrypt from "bcryptjs";
import mongoose, { Schema, Document } from "mongoose";
import { SUPPORTED_LOCALES, type SupportedLocale } from "../constants/locales.js";

export type UserRole = "customer" | "admin" | "vendor" | "super_admin";
export type PreferredLanguage = SupportedLocale;
export type DateFormat = "dd/mm/yyyy" | "mm/dd/yyyy" | "yyyy-mm-dd";
export type CurrencyCode = "EUR" | "USD" | "GBP";

export interface IUserAddress {
  label: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
  isDefault?: boolean;
}

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  phone?: string;
  addresses: IUserAddress[];
  preferredLanguage: PreferredLanguage;
  timezone: string;
  dateFormat: DateFormat;
  currency: CurrencyCode;
  taxId?: string;
  isActive: boolean;
  marketingEmailsEnabled: boolean;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const addressSchema = new Schema<IUserAddress>(
  {
    label: { type: String, required: true },
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { _id: false },
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, minlength: 8, select: false },
    role: {
      type: String,
      enum: ["customer", "admin", "vendor", "super_admin"],
      default: "customer",
    },
    phone: { type: String, trim: true },
    addresses: { type: [addressSchema], default: [] },
    preferredLanguage: {
      type: String,
      enum: [...SUPPORTED_LOCALES],
      default: "en",
    },
    timezone: { type: String, default: "Europe/Madrid" },
    dateFormat: {
      type: String,
      enum: ["dd/mm/yyyy", "mm/dd/yyyy", "yyyy-mm-dd"],
      default: "dd/mm/yyyy",
    },
    currency: {
      type: String,
      enum: ["EUR", "USD", "GBP"],
      default: "EUR",
    },
    taxId: {
      type: String,
      trim: true,
      match: /^[0-9A-Z]{8,9}[A-Z]$/,
    },
    isActive: { type: Boolean, default: true },
    marketingEmailsEnabled: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ preferredLanguage: 1 });

userSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = async function (
  candidatePassword: string,
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

export const User = mongoose.model<IUser>("User", userSchema);
