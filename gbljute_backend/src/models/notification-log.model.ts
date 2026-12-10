import mongoose, { Schema, Document } from "mongoose";

export type NotificationType = "abandoned_cart" | "low_stock";
export type NotificationStatus = "sent" | "skipped" | "failed";

export interface INotificationLog extends Document {
  type: NotificationType;
  channel: "email";
  recipient: string;
  status: NotificationStatus;
  cart?: mongoose.Types.ObjectId;
  reminder?: number;
  message?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const notificationLogSchema = new Schema<INotificationLog>(
  {
    type: {
      type: String,
      enum: ["abandoned_cart", "low_stock"],
      required: true,
    },
    channel: { type: String, enum: ["email"], default: "email" },
    recipient: { type: String, required: true },
    status: {
      type: String,
      enum: ["sent", "skipped", "failed"],
      required: true,
    },
    cart: { type: Schema.Types.ObjectId, ref: "Cart" },
    reminder: { type: Number, min: 1, max: 2 },
    message: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

notificationLogSchema.index({ type: 1, createdAt: -1 });
notificationLogSchema.index({ cart: 1, reminder: 1 });
notificationLogSchema.index({ recipient: 1, createdAt: -1 });

export const NotificationLog = mongoose.model<INotificationLog>(
  "NotificationLog",
  notificationLogSchema,
);
