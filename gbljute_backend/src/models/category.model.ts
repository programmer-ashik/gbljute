import mongoose, { Schema, Document, Model } from "mongoose";
import { PreferredLanguage } from "./user.model.js";
import { slugify } from "../utils/slug.js";
import { ApiError } from "../utils/api-error.js";
import {
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from "../constants/locales.js";

export interface ICategoryTranslation {
  name: string;
  description: string;
}

export type ICategoryTranslations = Record<SupportedLocale, ICategoryTranslation>;

export interface ICategory extends Document {
  heroSection?: { title: string; subtitle: string; description: string; imageUrl: string; enabled: boolean };
  previousSlugs?: string[];
  attributeDefinitions?: import("../constants/product-families.js").FamilyField[];
  name: string;
  slug: string;
  itemCodePrefix?: string;
  description: string;
  parentCategory?: mongoose.Types.ObjectId | null;
  icon?: string;
  image?: string;
  images?: string[];
  translations: ICategoryTranslations;
  translationPending?: boolean;
  translationRetryAt?: Date;
  translationLeaseUntil?: Date;
  isActive: boolean;
  sortOrder: number;
  deletedAt?: Date | null;
  deletedBy?: mongoose.Types.ObjectId | null;
  restoredAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  getLocalizedName(lang?: PreferredLanguage): string;
  getLocalizedDescription(lang?: PreferredLanguage): string;
  getLocalized(lang?: PreferredLanguage): { name: string; description: string };
}

export interface ICategoryModel extends Model<ICategory> {
  getCategoryTree(): Promise<unknown[]>;
}

const translationSchema = new Schema<ICategoryTranslation>(
  {
    name: { type: String },
    description: { type: String },
  },
  { _id: false },
);

const categorySchema = new Schema<ICategory, ICategoryModel>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    itemCodePrefix: { type: String, uppercase: true, match: /^[A-Z]{4}$/ },
    description: { type: String, default: "" },
    parentCategory: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    icon: { type: String },
    image: { type: String },
    images: { type: [String], default: undefined },
    heroSection: { title: { type: String, default: "" }, subtitle: { type: String, default: "" }, description: { type: String, default: "" }, imageUrl: { type: String, default: "" }, enabled: { type: Boolean, default: true } },
    translations: {
      en: { type: translationSchema, default: () => ({}) },
      es: { type: translationSchema, default: () => ({}) },
      nl: { type: translationSchema, default: () => ({}) },
      de: { type: translationSchema, default: () => ({}) },
      ar: { type: translationSchema, default: () => ({}) },
    },
    translationPending: { type: Boolean, default: false, index: true },
    translationRetryAt: { type: Date },
    translationLeaseUntil: { type: Date },
    isActive: { type: Boolean, default: true },
    previousSlugs: { type: [String], default: undefined },
    attributeDefinitions: { type: [Schema.Types.Mixed], default: undefined },
    sortOrder: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    restoredAt: { type: Date, default: null },
  },
  { timestamps: true },
);

categorySchema.index({ slug: 1 }, { unique: true });
categorySchema.index({ itemCodePrefix: 1 }, { unique: true, sparse: true });
categorySchema.index({ parentCategory: 1, isActive: 1 });
categorySchema.index({ isActive: 1, deletedAt: 1 });
categorySchema.index({ sortOrder: 1 });
categorySchema.index({ name: "text", "translations.en.name": "text" });

categorySchema.pre("validate", function (next) {
  if (!this.slug && this.name) {
    this.slug = slugify(this.name);
  }
  next();
});

categorySchema.pre("save", async function (next) {
  if (!this.parentCategory) {
    return next();
  }

  const CategoryModel = this.constructor as ICategoryModel;
  const parent = await CategoryModel.findById(this.parentCategory);

  if (!parent || parent.deletedAt) {
    return next(
      new ApiError(400, "Parent category not found", "PARENT_NOT_FOUND"),
    );
  }

  if (!parent.isActive) {
    return next(
      new ApiError(
        400,
        "Parent category must be active",
        "PARENT_INACTIVE",
      ),
    );
  }

  next();
});

categorySchema.methods.getLocalizedName = function (
  lang: PreferredLanguage = "en",
) {
  const locale = (SUPPORTED_LOCALES as readonly string[]).includes(lang)
    ? (lang as SupportedLocale)
    : "en";
  return this.translations?.[locale]?.name || this.translations?.en?.name || this.name;
};

categorySchema.methods.getLocalizedDescription = function (
  lang: PreferredLanguage = "en",
) {
  const locale = (SUPPORTED_LOCALES as readonly string[]).includes(lang)
    ? (lang as SupportedLocale)
    : "en";
  return (
    this.translations?.[locale]?.description ||
    this.translations?.en?.description ||
    this.description
  );
};

categorySchema.methods.getLocalized = function (
  lang: PreferredLanguage = "en",
) {
  return {
    name: this.getLocalizedName(lang),
    description: this.getLocalizedDescription(lang),
  };
};

categorySchema.statics.getCategoryTree = async function () {
  return this.aggregate([
    { $match: { parentCategory: null, isActive: true, deletedAt: null } },
    {
      $graphLookup: {
        from: "categories",
        startWith: "$_id",
        connectFromField: "_id",
        connectToField: "parentCategory",
        as: "children",
        depthField: "depth",
        restrictSearchWithMatch: { isActive: true, deletedAt: null },
      },
    },
    { $sort: { sortOrder: 1 } },
  ]);
};

export const Category = mongoose.model<ICategory, ICategoryModel>(
  "Category",
  categorySchema,
);
