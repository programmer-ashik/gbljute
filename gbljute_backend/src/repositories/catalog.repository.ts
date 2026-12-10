import { FilterQuery, Model, Types } from "mongoose";
import type { IProduct } from "../models/product.model.js";
import type { ICategory } from "../models/category.model.js";
import type {
  CatalogEventType,
  ICatalogEvent,
} from "../models/catalog-event.model.js";
import type { SupportedLocale } from "../constants/locales.js";
import { SUPPORTED_LOCALES } from "../constants/locales.js";
import type { CatalogSourceProduct } from "../types/catalog.types.js";

export type CatalogSort = "newest" | "name" | "price_asc" | "price_desc" | "moq";

export interface CatalogQueryFilter {
  categoryIds?: string[];
  search?: string;
  /** Only products sold through the B2B channel (default for the catalogue). */
  b2bOnly?: boolean;
  customizable?: boolean;
  minPrice?: number;
  maxPrice?: number;
  maxMoq?: number;
  ids?: string[];
  language: SupportedLocale;
}

export interface CatalogEventInput {
  type: CatalogEventType;
  qr?: string;
  mkt?: string;
  category?: string;
  product?: string;
  visitorId: string;
  language: SupportedLocale;
}

const CATEGORY_FIELDS = "name slug translations parentCategory sortOrder image";
const SUBCATEGORY_FIELDS = "name slug translations";

const SORTS: Record<CatalogSort, Record<string, 1 | -1>> = {
  newest: { createdAt: -1 },
  name: { name: 1 },
  price_asc: { basePrice: 1, name: 1 },
  price_desc: { basePrice: -1, name: 1 },
  moq: { minimumOrderQty: 1, name: 1 },
};

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export class CatalogRepository {
  constructor(
    private productModel: Model<IProduct>,
    private categoryModel: Model<ICategory>,
    private eventModel: Model<ICatalogEvent>,
  ) {}

  /** Same visibility rule as the storefront: only products in active categories. */
  private async activeCategoryIds(): Promise<Types.ObjectId[]> {
    const rows = await this.categoryModel
      .find({ isActive: true, deletedAt: null })
      .select("_id")
      .lean();
    return rows.map((row) => row._id as Types.ObjectId);
  }

  private async buildFilter(input: CatalogQueryFilter): Promise<FilterQuery<IProduct>> {
    const activeIds = await this.activeCategoryIds();
    const filter: FilterQuery<IProduct> = {
      isActive: true,
      category: { $in: activeIds },
    };
    const and: FilterQuery<IProduct>[] = [];

    if (input.ids?.length) {
      filter._id = { $in: input.ids.map((id) => new Types.ObjectId(id)) };
    }

    if (input.categoryIds?.length) {
      const ids = input.categoryIds.map((id) => new Types.ObjectId(id));
      and.push({ $or: [{ category: { $in: ids } }, { subcategory: { $in: ids } }] });
    }

    if (input.b2bOnly) {
      and.push({ isB2B: { $ne: false } });
    }

    if (input.customizable) {
      and.push({ isCustomizable: true });
    }

    if (input.search) {
      const rx = new RegExp(escapeRegex(input.search), "i");
      and.push({
        $or: [
          { itemCode: rx },
          { sku: rx },
          { hsCode: rx },
          { name: rx },
          { description: rx },
          ...SUPPORTED_LOCALES.flatMap((locale) => [
            { [`translations.title.${locale}`]: rx },
            { [`translations.${locale}.name`]: rx },
          ]),
        ],
      });
    }

    if (input.minPrice !== undefined || input.maxPrice !== undefined) {
      const range: { $gte?: number; $lte?: number } = {};
      if (input.minPrice !== undefined) range.$gte = input.minPrice;
      if (input.maxPrice !== undefined) range.$lte = input.maxPrice;
      and.push({ basePrice: range });
    }

    if (input.maxMoq !== undefined) {
      and.push({ minimumOrderQty: { $lte: input.maxMoq } });
    }

    if (and.length) filter.$and = and;
    return filter;
  }

  async list(
    input: CatalogQueryFilter,
    sort: CatalogSort,
    skip: number,
    limit: number,
  ): Promise<{ data: CatalogSourceProduct[]; total: number }> {
    const filter = await this.buildFilter(input);
    const [data, total] = await Promise.all([
      this.productModel
        .find(filter)
        .sort(SORTS[sort])
        .skip(skip)
        .limit(limit)
        .populate("category", CATEGORY_FIELDS)
        .populate("subcategory", SUBCATEGORY_FIELDS)
        .lean(),
      this.productModel.countDocuments(filter),
    ]);
    return { data: data as unknown as CatalogSourceProduct[], total };
  }

  async count(input: CatalogQueryFilter): Promise<number> {
    return this.productModel.countDocuments(await this.buildFilter(input));
  }

  /** Cheap fingerprint of a result set; used to invalidate cached PDFs. */
  async stamp(input: CatalogQueryFilter): Promise<string> {
    const filter = await this.buildFilter(input);
    const [count, latest] = await Promise.all([
      this.productModel.countDocuments(filter),
      this.productModel.findOne(filter).sort({ updatedAt: -1 }).select("updatedAt").lean(),
    ]);
    const time = latest?.updatedAt ? new Date(latest.updatedAt as Date).getTime() : 0;
    return `${count}-${time}`;
  }

  async findByIdOrSlug(value: string): Promise<CatalogSourceProduct | null> {
    const query = /^[0-9a-fA-F]{24}$/.test(value)
      ? { _id: value }
      : { $or: [{ slug: value.toLowerCase() }, { slugPath: value.toLowerCase() }] };
    const doc = await this.productModel
      .findOne({ ...query, isActive: true })
      .populate("category", CATEGORY_FIELDS)
      .populate("subcategory", SUBCATEGORY_FIELDS)
      .lean();
    return (doc as unknown as CatalogSourceProduct | null) ?? null;
  }

  async recordEvent(input: CatalogEventInput): Promise<void> {
    await this.eventModel.create({
      type: input.type,
      qr: input.qr,
      mkt: input.mkt,
      category: input.category,
      product: input.product ? new Types.ObjectId(input.product) : undefined,
      visitorId: input.visitorId,
      language: input.language,
    });
  }

  async analytics(since: Date) {
    const base = { createdAt: { $gte: since } };
    const grouped = (field: "qr" | "mkt" | "category", extra: object = {}) =>
      this.eventModel.aggregate([
        { $match: { ...base, ...extra, [field]: { $ne: null } } },
        {
          $group: {
            _id: `$${field}`,
            events: { $sum: 1 },
            visitors: { $addToSet: "$visitorId" },
          },
        },
        { $project: { _id: 0, code: "$_id", events: 1, visitors: { $size: "$visitors" } } },
        { $sort: { events: -1 } },
        { $limit: 25 },
      ]);

    const [byQr, byMarketer, byCategory, topProducts, totals] = await Promise.all([
      grouped("qr"),
      grouped("mkt"),
      grouped("category", { type: "category_view" }),
      this.eventModel.aggregate([
        { $match: { ...base, product: { $ne: null } } },
        {
          $group: {
            _id: "$product",
            views: { $sum: { $cond: [{ $eq: ["$type", "product_view"] }, 1, 0] } },
            compares: { $sum: { $cond: [{ $eq: ["$type", "compare"] }, 1, 0] } },
            specSheets: { $sum: { $cond: [{ $eq: ["$type", "spec_download"] }, 1, 0] } },
            boqAdds: { $sum: { $cond: [{ $eq: ["$type", "boq_add"] }, 1, 0] } },
          },
        },
        { $addFields: { score: { $add: ["$views", "$compares", "$specSheets", { $multiply: ["$boqAdds", 3] }] } } },
        { $sort: { score: -1 } },
        { $limit: 15 },
        {
          $lookup: {
            from: "products",
            localField: "_id",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: { path: "$product", preserveNullAndEmptyArrays: false } },
        {
          $project: {
            _id: 0,
            id: { $toString: "$_id" },
            name: "$product.name",
            itemCode: "$product.itemCode",
            views: 1,
            compares: 1,
            specSheets: 1,
            boqAdds: 1,
          },
        },
      ]),
      this.eventModel.aggregate([
        { $match: base },
        { $group: { _id: "$type", count: { $sum: 1 } } },
        { $project: { _id: 0, type: "$_id", count: 1 } },
        { $sort: { count: -1 } },
      ]),
    ]);

    return { since, totals, byQr, byMarketer, byCategory, topProducts };
  }
}
