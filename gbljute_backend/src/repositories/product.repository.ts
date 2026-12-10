import {
  Model,
  FilterQuery,
  UpdateQuery,
  Types,
  PipelineStage,
  ClientSession,
} from "mongoose";
import { IProduct } from "../models/product.model.js";
import { SUPPORTED_LOCALES } from "../constants/locales.js";

export class ProductRepository {
  constructor(private model: Model<IProduct>) {}

  async findById(id: string): Promise<IProduct | null> {
    return this.model
      .findById(id)
      .populate("category", "name slug parentCategory")
      .populate("subcategory", "name slug")
      .lean() as unknown as Promise<IProduct | null>;
  }

  async findBySlug(slug: string): Promise<IProduct | null> {
    const normalized = decodeURIComponent(slug).trim().toLowerCase();
    return this.model
      .findOne({ slug: normalized })
      .populate("category", "name slug parentCategory")
      .populate("subcategory", "name slug")
      .lean() as unknown as Promise<IProduct | null>;
  }

  async findBySlugOrPath(value: string): Promise<IProduct | null> {
    const slug = decodeURIComponent(value).trim().toLowerCase();
    return this.model
      .findOne({ $or: [{ slug }, { slugPath: slug }] })
      .populate("category", "name slug parentCategory")
      .populate("subcategory", "name slug")
      .lean() as unknown as Promise<IProduct | null>;
  }

  async findBySlugPath(slugPath: string): Promise<IProduct | null> {
    const normalized = decodeURIComponent(slugPath).replace(/^\/+|\/+$/g, "").toLowerCase();
    return this.model
      .findOne({ slugPath: normalized })
      .populate("category", "name slug parentCategory")
      .populate("subcategory", "name slug")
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
    return doc.toObject() as IProduct;
  }

  async update(
    id: string,
    data: UpdateQuery<IProduct>,
    options: { session?: ClientSession } = {},
  ): Promise<IProduct | null> {
    const doc = await this.model.findById(id, null, { session: options.session });
    if (!doc) return null;
    doc.set(data);
    await doc.save({ session: options.session });
    await doc.populate("category", "name slug parentCategory");
    await doc.populate("subcategory", "name slug");
    return doc.toObject() as IProduct;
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
      .findOne({ "variants.sku": sku })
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
    return this.model
      .findOneAndUpdate(
        { _id: productId, "variants.sku": sku },
        { $inc: { "variants.$.stock": quantity } },
        { new: true, session },
      )
      .lean() as unknown as Promise<IProduct | null>;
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

    if (filter.categoryIds?.length) {
      const ids = (filter.categoryIds as string[]).map((id) => new Types.ObjectId(id));
      andFilters.push({
        $or: [{ category: { $in: ids } }, { subcategory: { $in: ids } }],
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

    if (options.sort) {
      pipeline.push({ $sort: options.sort });
    }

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
      $or: [{ category: categoryId }, { subcategory: categoryId }],
      ...filter,
    });
  }

  async reassignCategory(fromId: string, toId: string) {
    return this.model.updateMany(
      { $or: [{ category: fromId }, { subcategory: fromId }] },
      { $set: { category: toId, subcategory: null } },
    );
  }

  async getProductCountsByCategory() {
    return this.model.aggregate<{ _id: Types.ObjectId; productCount: number }>([
      { $match: { isActive: true } },
      { $group: { _id: "$category", productCount: { $sum: 1 } } },
      { $sort: { productCount: -1 } },
    ]);
  }
}
