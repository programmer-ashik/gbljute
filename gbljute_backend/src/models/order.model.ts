import mongoose, { Schema, Document } from "mongoose";
import { ProductSize } from "./product.model.js";

export type OrderStatus =
  | "pending"
  | "paid"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export type PaymentMethod =
  | "card"
  | "paypal"
  | "cod"
  | "klarna"
  | "ideal"
  | "bancontact"
  | "usdt";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export interface IOrderItemVariant {
  sku: string;
  size: ProductSize;
  color: string;
}

export interface IOrderItem {
  product: mongoose.Types.ObjectId;
  name: string;
  variant: IOrderItemVariant;
  quantity: number;
  price: number;
}

export interface IShippingAddress {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
}

export interface IOrderNote {
  text: string;
  author: string;
  createdAt: Date;
}

export interface IOrderActivity {
  type: string;
  message: string;
  actor?: string;
  createdAt: Date;
}

export interface IOrder extends Document {
  user: mongoose.Types.ObjectId;
  orderNumber: string;
  items: IOrderItem[];
  shippingAddress: IShippingAddress;
  billingAddress?: IShippingAddress;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  currency: "EUR" | "USD" | "GBP" | "USDT";
  subtotal: number;
  shippingCost: number;
  tax: number;
  discount: number;
  total: number;
  carrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  partiallyFulfilled: boolean;
  /** True once the items went back into stock (cancel or refund with restock), so it never happens twice. */
  stockRestored?: boolean;
  internalNotes: IOrderNote[];
  activityLog: IOrderActivity[];
  createdAt: Date;
  updatedAt: Date;
}

const orderItemVariantSchema = new Schema<IOrderItemVariant>(
  {
    sku: { type: String, required: true },
    size: {
      type: String,
      enum: ["S", "M", "L", "XL", "ONE"],
      required: true,
    },
    color: { type: String, required: true },
  },
  { _id: false },
);

const orderItemSchema = new Schema<IOrderItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    variant: { type: orderItemVariantSchema, required: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const shippingAddressSchema = new Schema<IShippingAddress>(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
  },
  { _id: false },
);

const orderNoteSchema = new Schema<IOrderNote>(
  {
    text: { type: String, required: true },
    author: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const orderActivitySchema = new Schema<IOrderActivity>(
  {
    type: { type: String, required: true },
    message: { type: String, required: true },
    actor: { type: String },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const orderSchema = new Schema<IOrder>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    orderNumber: { type: String, required: true, unique: true },
    items: { type: [orderItemSchema], required: true },
    shippingAddress: { type: shippingAddressSchema, required: true },
    billingAddress: { type: shippingAddressSchema },
    status: {
      type: String,
      enum: ["pending", "paid", "processing", "shipped", "delivered", "cancelled"],
      default: "pending",
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },
    paymentMethod: {
      type: String,
      enum: ["card", "paypal", "cod", "klarna", "ideal", "bancontact", "usdt"],
      default: "card",
    },
    currency: {
      type: String,
      enum: ["EUR", "USD", "GBP", "USDT"],
      default: "EUR",
    },
    subtotal: { type: Number, required: true, min: 0 },
    shippingCost: { type: Number, required: true, min: 0, default: 0 },
    tax: { type: Number, required: true, min: 0, default: 0 },
    discount: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    carrier: { type: String },
    trackingNumber: { type: String },
    trackingUrl: { type: String },
    stockRestored: { type: Boolean, default: false },
    partiallyFulfilled: { type: Boolean, default: false },
    internalNotes: { type: [orderNoteSchema], default: [] },
    activityLog: { type: [orderActivitySchema], default: [] },
  },
  { timestamps: true },
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1 });
orderSchema.index({ "items.variant.sku": 1 });
orderSchema.index({ trackingNumber: 1 });
orderSchema.index({ "shippingAddress.country": 1 });
orderSchema.index({ "shippingAddress.fullName": 1 });
orderSchema.index({ "shippingAddress.phone": 1 });

export const Order = mongoose.model<IOrder>("Order", orderSchema);
