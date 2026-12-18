import bcrypt from "bcryptjs";
import mongoose, { Schema, Document } from "mongoose";
import { SUPPORTED_LOCALES, type SupportedLocale } from "../constants/locales.js";

export type UserRole = "customer" | "admin" | "vendor" | "super_admin";
export type PreferredLanguage = SupportedLocale;
export type DateFormat = "dd/mm/yyyy" | "mm/dd/yyyy" | "yyyy-mm-dd";
export type CurrencyCode = "EUR" | "USD" | "GBP";
/**
 * Trade-buyer review. Accounts created before the price lock have no status and count as
 * approved; new registrations start as "pending" until an admin decides.
 */
export type BuyerStatus = "pending" | "approved" | "rejected";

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
  companyName?: string;
  /** ISO 3166-1 alpha-2 country code of the company. */
  country?: string;
  vatNumber?: string;
  eoriNumber?: string;
  buyerStatus?: BuyerStatus;
  buyerReviewedAt?: Date;
  buyerReviewedBy?: mongoose.Types.ObjectId;
  /** Shown to the buyer in the decision email. */
  buyerReviewNote?: string;
  /** Staff two-factor sign-in. The secret fields are never selected by default. */
  twoFactorEnabled?: boolean;
  twoFactorEnabledAt?: Date;
  twoFactorSecret?: string;
  twoFactorPendingSecret?: string;
  twoFactorRecoveryCodes?: string[];
  twoFactorLastStep?: number;
  twoFactorFailures?: number;
  twoFactorLockedUntil?: Date;
  /** Staff only: the role that sets permissions. Admins without one keep full access. */
  staffRole?: mongoose.Types.ObjectId | null;
  /** Staff invitations: the account exists but has no usable password until accepted. */
  invitedAt?: Date;
  invitedBy?: mongoose.Types.ObjectId;
  invitationAcceptedAt?: Date;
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
    companyName: { type: String, trim: true, maxlength: 160 },
    country: { type: String, trim: true, uppercase: true, match: /^[A-Z]{2}$/ },
    vatNumber: { type: String, trim: true, uppercase: true, maxlength: 20 },
    eoriNumber: { type: String, trim: true, uppercase: true, maxlength: 20 },
    // No default on purpose: a missing status means "registered before the price lock".
    buyerStatus: { type: String, enum: ["pending", "approved", "rejected"] },
    buyerReviewedAt: { type: Date },
    buyerReviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    buyerReviewNote: { type: String, trim: true, maxlength: 1000 },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorEnabledAt: { type: Date },
    // Encrypted (AES-256-GCM); see utils/totp.ts.
    twoFactorSecret: { type: String, select: false },
    twoFactorPendingSecret: { type: String, select: false },
    // SHA-256 hashes of the unused recovery codes.
    twoFactorRecoveryCodes: { type: [String], select: false, default: undefined },
    twoFactorLastStep: { type: Number, select: false },
    twoFactorFailures: { type: Number, select: false },
    twoFactorLockedUntil: { type: Date, select: false },
    staffRole: { type: Schema.Types.ObjectId, ref: "StaffRole", default: null },
    invitedAt: { type: Date },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User" },
    invitationAcceptedAt: { type: Date },
    isActive: { type: Boolean, default: true },
    marketingEmailsEnabled: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ preferredLanguage: 1 });
userSchema.index({ buyerStatus: 1, createdAt: -1 });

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
