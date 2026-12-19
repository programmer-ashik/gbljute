import mongoose, { Schema, Document } from "mongoose";

/** One message in a quotation's thread, between the buyer and our team. */
export interface IQuotationMessage extends Document {
  quotation: mongoose.Types.ObjectId;
  author: "buyer" | "staff";
  authorId?: mongoose.Types.ObjectId;
  /** Shown to the other side: the buyer's name, or the staff member's first name. */
  authorName: string;
  body: string;
  attachments: Array<{ url: string; name?: string }>;
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IQuotationMessage>(
  {
    quotation: { type: Schema.Types.ObjectId, ref: "Quotation", required: true, index: true },
    author: { type: String, enum: ["buyer", "staff"], required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User" },
    authorName: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, trim: true, maxlength: 4000, default: "" },
    attachments: {
      type: [new Schema({ url: { type: String, required: true }, name: { type: String, trim: true } }, { _id: false })],
      default: [],
    },
  },
  { timestamps: true },
);

messageSchema.index({ quotation: 1, createdAt: 1 });

export const QuotationMessage = mongoose.model<IQuotationMessage>("QuotationMessage", messageSchema);
