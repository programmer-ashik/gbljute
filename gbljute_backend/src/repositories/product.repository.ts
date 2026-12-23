import {
  Model,
  FilterQuery,
  UpdateQuery,
  Types,
  PipelineStage,
  ClientSession,
} from "mongoose";
import { catalogueTaxonomy } from "../services/family-catalogue.service.js";
import { skuKey } from "../utils/sku-identity.js";
import { ApiError } from "../utils/api-error.js";
import { IProduct } from "../models/product.model.js";
import { SUPPORTED_LOCALES } from "../constants/locales.js";

export class ProductRepository {
  constructor(private model: Model<IProduct>) {}

  async findById(id: string): Promise<IProduct | null> {
    return this.model
      .findById(id)
      .populate("category", "name slug parentCategory translations")
      .populate("subcategory", "name slug translations")
      .lean() as unknown as Promise<IProduct | null>;
  }

  async findBySlug(slug: string): Promise<IProduct | null> {
    const normalized = decodeURIComponent(slug).trim().toLowerCase();
    return this.model
      .findOne({ slug: normalized })
      .populate("category", "name slug parentCategory translations")
      .populate("subcategory", "name slug translations")
      .lean() as unknown as Promise<IProduct | null>;
  }

  async findBySlugOrPath(value: string): Promise<IProduct | null> {
    const slug = decodeURIComponent(value).trim().toLowerCase();
    return this.model
      .findOne({ $or: [{ slug }, { slugPath: slug }, { previousPaths: slug }] })
      .populate("category", "name slug parentCategory translations")
      .populate("subcategory", "name slug translations")
      .lean() as unknown as Promise<IProduct | null>;
  }

  async findBySlugPath(slugPath: string): Promise<IProduct | null> {
    const normalized = decodeURIComponent(slugPath).replace(/^\/+|\/+$/g, "").toLowerCase();
    return this.model
      .findOne({ $or: [{ slugPath: normalized }, { previousPaths: normalized }] })
      .populate("category", "name slug parentCategory translations")
      .populate("subcategory", "name slug translations")
      .lean() as unknown as Promise<IProduct | null>;
  }

  async findOne(filter: FilterQuery<IProduct>): Promise<IProduct | null> {
    return this.model
      .findOne(filter)
      .lean() as unknown as Promise<IProduct | null>;
  }

  async findAll(
    filter: FilterQuery<IProduct> = {},
    options: any = {},
  ): Promise<IProduct[]> {
    const query = this.model.find(filter);
    if (options.sort) query.sort(options.sort);
    if (options.limit) query.limit(options.limit);
    if (options.skip) query.skip(options.skip);
    return query.lean() as unknown as Promise<IProduct[]>;
  }

  async create(data: Partial<IProduct>): Promise<IProduct> {
    const doc = await this.model.create(data);
    const result = doc.toObject() as IProduct;
    delete result.csvImportKey;
    delete result.reservedSkus;
    return result;
  }

  async update(
    id: string,
    data: UpdateQuery<IProduct>,
    options: { session?: ClientSession } = {},
  ): Promise<IProduct | null> {
    const doc = await this.model.findById(id, null, { session: options.session }).select("+reservedSkus");
    if (!doc) return null;
    if (Array.isArray(data.variants)) {
      const prior = new Map(doc.variants.map(v => [skuKey(v.sku), v.sku]));
      const reserved = new Set([...(doc.reservedSkus ?? []), ...prior.keys()]);
      for (const variant of data.variants) {
        if (reserved.has(skuKey(variant.sku)) && prior.get(skuKey(variant.sku)) !== variant.sku) {
          throw new ApiError(409, "SKU is retired or has different capitalization");
        }
      }
      doc.reservedSkus = [...reserved];
      doc.increment();
    }
    doc.set(data);
    await doc.save({ session: options.session });
    await doc.populate("category", "name slug parentCategory");
    await doc.populate("subcategory", "name slug");
    const result = doc.toObject() as IProduct;
    delete result.csvImportKey;
    delete result.reservedSkus;
    return result;
  }

  async delete(id: string): Promise<IProduct | null> {
    return this.model
      .findByIdAndDelete(id)
      .lean() as unknown as Promise<IProduct | null>;
  }

  async count(filter: FilterQuery<IProduct> = {}): Promise<number> {
    return this.model.countDocuments(filter);
  }

  async exists(filter: FilterQuery<IProduct>): Promise<boolean> {
    return (await this.model.exists(filter)) !== null;
  }

  async findBySku(sku: string): Promise<IProduct | null> {
    return this.model
      .findOne({ $or: [{ "variants.sku": sku }, { reservedSkus: skuKey(sku) }] }).collation({ locale: "en", strength: 2 })
      .lean() as unknown as Promise<IProduct | null>;
  }

  async incrementSalesCount(
    productId: string,
    quantity: number,
    session?: ClientSession,
  ): Promise<IProduct | null> {
    if (quantity <= 0) {
      return this.findById(productId);
    }
    return this.model
      .findByIdAndUpdate(
        productId,
        { $inc: { salesCount: quantity } },
        { new: true, session },
      )
      .lean() as unknown as Promise<IProduct | null>;
  }

  async updateStock(
    productId: string,
    sku: string,
    quantity: number,
    session?: ClientSession,
  ): Promise<IProduct | null> {
    // A decrease only matches while the variant still has enough stock, so two orders for
    // the last pieces cannot push it below zero: the second gets null ("not enough stock").
    const changed = await this.model.updateOne(
      {
        _id: productId,
        variants: { $elemMatch: { sku, ...(quantity < 0 ? { stock: { $gte: -quantity } } : {}) } },
      },
      { $inc: { "variants.$.stock": quantity } },
      { session },
    );
    if (!changed.matchedCount) return null;
    // Keep the product total (shown in lists and filters) equal to the sum of its variants.
    await this.model.updateOne(
      { _id: productId },
      [{ $set: { stock: { $sum: "$variants.stock" } } }],
      { session },
    );
    return this.model.findById(productId).session(session ?? null).lean() as unknown as Promise<IProduct | null>;
  }

  async getProductsWithAggregation(filter: any = {}, options: any = {}) {
    const pipeline: PipelineStage[] = [];

    const match: FilterQuery<IProduct> = {};
    const andFilters: FilterQuery<IProduct>[] = [];

    if (filter.isActive !== undefined && filter.isActive !== "") {
      match.isActive = filter.isActive === true || filter.isActive === "true";
    } else if (filter.includeInactive !== true && filter.includeInactive !== "true") {
      match.isActive = true;
    }

    if (filter.publicScope) andFilters.push(filter.publicScope);
    if (filter.categoryIds?.length) {
      const ids = (filter.categoryIds as string[]).map((id) => new Types.ObjectId(id));
      andFilters.push({
        $or: [{ category: { $in: ids }, subcategory: null }, { subcategory: { $in: ids } }, { secondaryCategoryIds: { $in: ids } }],
      });
    } else if (filter.subcategory) {
      match.subcategory = new Types.ObjectId(filter.subcategory);
    } else if (filter.category) {
      const categoryId = new Types.ObjectId(filter.category);
      andFilters.push({
        $or: [{ category: categoryId }, { subcategory: categoryId }],
      });
    }

    if (filter.search) {
      const escaped = String(filter.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(escaped, "i");
      const language = filter.language && SUPPORTED_LOCALES.includes(filter.language)
        ? filter.language
        : "en";
      const locales = SUPPORTED_LOCALES.filter((item) => item !== language);
      andFilters.push({
        $or: [
          { itemCode: rx },
          { sku: rx },
          { "variants.sku": rx },
          { hsCode: rx },
          { [`translations.title.${language}`]: rx },
          { [`translations.${language}.name`]: rx },
          { [`translations.${language}.description`]: rx },
          { name: rx },
          { description: rx },
          { [`translations.description.${language}`]: rx },
          ...locales.flatMap((item) => [
            { [`translations.title.${item}`]: rx },
            { [`translations.${item}.name`]: rx },
          ]),
        ],
      });
    }

    if (filter.itemCode) {
      const escaped = String(filter.itemCode).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      match.itemCode = new RegExp(escaped, "i");
    }

    if (filter.isCustomizable === true || filter.isCustomizable === "true") {
      match.isCustomizable = true;
    } else if (filter.isCustomizable === false || filter.isCustomizable === "false") {
      match.isCustomizable = false;
    }
    if (filter.isB2B === true || filter.isB2B === "true") {
      match.isB2B = true;
    }
    if (filter.isB2C === true || filter.isB2C === "true") {
      match.isB2C = true;
    }

    if (filter.discountActive === true || filter.discountActive === "true") {
      const now = new Date();
      andFilters.push({
        "discount.isActive": true,
        $or: [
          { "discount.startDate": { $exists: false } },
          { "discount.startDate": null },
          { "discount.startDate": { $lte: now } },
        ],
      });
      andFilters.push({
        $or: [
          { "discount.endDate": { $exists: false } },
          { "discount.endDate": null },
          { "discount.endDate": { $gte: now } },
        ],
      });
    }

    if (andFilters.length > 0) {
      match.$and = andFilters;
    }

    if (filter.minPrice !== undefined || filter.maxPrice !== undefined) {
      match.basePrice = {};
      if (filter.minPrice !== undefined) {
        match.basePrice.$gte = filter.minPrice;
      }
      if (filter.maxPrice !== undefined) {
        match.basePrice.$lte = filter.maxPrice;
      }
    }

    pipeline.push({ $match: match });
    if (options.sort) {
      pipeline.push({ $sort: options.sort });
    }

    pipeline.push({
      $lookup: {
        from: "categories",
        localField: "category",
        foreignField: "_id",
        as: "categoryData",
      },
    });

    pipeline.push({
      $unwind: {
        path: "$categoryData",
        preserveNullAndEmptyArrays: true,
      },
    });

    pipeline.push({
      $match: {
        "categoryData.isActive": true,
        $or: [
          { "categoryData.deletedAt": null },
          { "categoryData.deletedAt": { $exists: false } },
        ],
      },
    });

    pipeline.push({
      $project: {
        _id: 1,
        createdAt: 1,
        lifecycle: 1,
        secondaryCategoryIds: 1,
        name: 1,
        description: 1,
        slug: 1,
        slugPath: 1,
        sku: 1,
        stock: 1,
        basePrice: 1,
        discountPrice: 1,
        variants: 1,
        images: 1,
        colorGalleries: 1,
        volumeTiers: 1,
        boxPricing: 1,
        customization: 1,
        seo: 1,
        subcategory: 1,
        category: 1,
        categoryName: "$categoryData.name",
        categorySlug: "$categoryData.slug",
        averageRating: 1,
        totalReviews: 1,
        translations: 1,
        isActive: 1,
        isFeatured: 1,
        salesCount: { $ifNull: ["$salesCount", 0] },
        isNewArrival: { $ifNull: ["$isNewArrival", true] },
        discount: {
          $ifNull: [
            "$discount",
            {
              type: "none",
              value: 0,
              discountPrice: 0,
              isActive: false,
            },
          ],
        },
        localizedName: {
          $ifNull: [
            `$translations.title.${SUPPORTED_LOCALES.includes(filter.language) ? filter.language : "en"}`,
            {
              $ifNull: [
                `$translations.${SUPPORTED_LOCALES.includes(filter.language) ? filter.language : "en"}.name`,
                "$name",
              ],
            },
          ],
        },
      },
    });

    const dataStages: PipelineStage.FacetPipelineStage[] = [];
    if (options.skip) {
      dataStages.push({ $skip: options.skip });
    }
    if (options.limit) {
      dataStages.push({ $limit: options.limit });
    }

    const results = await this.model.aggregate([
      ...pipeline,
      {
        $facet: {
          data: dataStages,
          total: [{ $count: "count" }],
        },
      },
    ]);

    return {
      data: results[0]?.data || [],
      total: results[0]?.total[0]?.count || 0,
    };
  }

  async search(
    search: string,
    language: (typeof SUPPORTED_LOCALES)[number] = "en",
    filter: any = {},
    options: any = {},
  ) {
    return this.getProductsWithAggregation(
      { ...filter, search, language },
      options,
    );
  }

  async countByCategory(
    categoryId: string,
    filter: FilterQuery<IProduct> = {},
  ): Promise<number> {
    return this.count({
      $or: [{ category: categoryId }, { subcategory: categoryId }, { secondaryCategoryIds: categoryId }],
      ...filter,
    });
  }

  async reassignCategory(fromId: string, toId: string) {
    const from = new Types.ObjectId(fromId);
    const to = new Types.ObjectId(toId);
    const movePrimary = { $or: [{ $eq: ["$category", from] }, { $eq: ["$subcategory", from] }] };
    return this.model.updateMany(
      { $or: [{ category: from }, { subcategory: from }, { secondaryCategoryIds: from }] },
      [
        { $set: { category: { $cond: [movePrimary, to, "$category"] }, subcategory: { $cond: [movePrimary, null, "$subcategory"] },
          secondaryCategoryIds: { $map: { input: { $ifNull: ["$secondaryCategoryIds", []] }, as: "id", in: { $cond: [{ $eq: ["$$id", from] }, to, "$$id"] } } } } },
        { $set: { secondaryCategoryIds: { $setDifference: ["$secondaryCategoryIds", ["$category", "$subcategory"]] } } },
      ],
    );
  }

  async getProductCountsByCategory() {
    const taxonomy = await catalogueTaxonomy();
    const nodes = new Map(taxonomy.map(e => [String(e.row._id), e]));
    const canonical = new Map(taxonomy.map(e => [e.row.slug, String(e.row._id)]));
    const groups = await this.model.aggregate<{ _id: { category: Types.ObjectId; subcategory?: Types.ObjectId; secondary?: Types.ObjectId[] }; count: number }>([
      { $match: { isActive: true, lifecycle: { $nin: ["draft", "archived"] } } },
      { $group: { _id: { category: "$category", subcategory: "$subcategory", secondary: "$secondaryCategoryIds" }, count: { $sum: 1 } } },
    ]);
    const counts = new Map<string, number>();
    for (const { _id, count } of groups) {
      if (!nodes.has(String(_id.category)) || (_id.subcategory && !nodes.has(String(_id.subcategory)))) continue;
      const categories = new Set<string>();
      for (const id of [_id.subcategory ?? _id.category, ...(_id.secondary ?? [])]) {
        const entry = nodes.get(String(id));
        if (!entry) continue;
        entry.path.forEach(node => categories.add(String(node._id)));
        const family = entry.family && canonical.get(entry.family);
        if (family) categories.add(family);
      }
      for (const id of categories) counts.set(id, (counts.get(id) ?? 0) + count);
    }
    return [...counts].map(([id, productCount]) => ({ _id: new Types.ObjectId(id), productCount }))
      .sort((a, b) => b.productCount - a.productCount);
  }
}
