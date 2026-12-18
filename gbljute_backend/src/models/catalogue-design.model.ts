import mongoose, { Schema, type Document } from "mongoose";

/** One saved PDF catalogue design plus its last saved versions. Validated by `catalogueDesignSchema`. */
export interface ICatalogueDesignDoc extends Document {
  key: string;
  design: Record<string, unknown>;
  history: { design: Record<string, unknown>; savedAt: Date; savedBy?: string }[];
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const catalogueDesignSchema = new Schema<ICatalogueDesignDoc>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    design: { type: Schema.Types.Mixed, required: true },
    history: {
      type: [new Schema({ design: Schema.Types.Mixed, savedAt: Date, savedBy: String }, { _id: false })],
      default: [],
    },
    updatedBy: String,
  },
  { timestamps: true, collection: "catalogue_designs", minimize: false },
);

export const CatalogueDesignModel = mongoose.model<ICatalogueDesignDoc>("CatalogueDesign", catalogueDesignSchema);
