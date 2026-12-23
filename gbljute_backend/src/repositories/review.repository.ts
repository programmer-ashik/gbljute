import mongoose, { ClientSession, Model, FilterQuery, UpdateQuery } from "mongoose";
import { IReview } from "../models/review.model.js";

export class ReviewRepository {
  constructor(private model: Model<IReview>) {}

  async findById(id: string): Promise<IReview | null> {
    return this.model
      .findById(id)
      .populate("user", "name email")
      .populate("product", "name images sku")
      .lean() as unknown as Promise<IReview | null>;
  }

  async findOne(filter: FilterQuery<IReview>): Promise<IReview | null> {
    return this.model
      .findOne(filter)
      .lean() as unknown as Promise<IReview | null>;
  }

  async findAll(
    filter: FilterQuery<IReview> = {},
    options: any = {},
  ): Promise<IReview[]> {
    const query = this.model.find(filter);
    if (options.populate) {
      for (const item of options.populate) {
        query.populate(item);
      }
    }
    if (options.sort) query.sort(options.sort);
    if (options.limit) query.limit(options.limit);
    if (options.skip) query.skip(options.skip);
    return query.lean() as unknown as Promise<IReview[]>;
  }

  async create(
    data: Partial<IReview>,
    session?: ClientSession,
  ): Promise<IReview> {
    const [doc] = await this.model.create(
      [data],
      session ? { session } : undefined,
    );
    return doc.toObject() as IReview;
  }

  async update(
    id: string,
    data: UpdateQuery<IReview>,
  ): Promise<IReview | null> {
    return this.model
      .findByIdAndUpdate(id, data, { new: true })
      .lean() as unknown as Promise<IReview | null>;
  }

  async delete(id: string): Promise<IReview | null> {
    return this.model
      .findByIdAndDelete(id)
      .lean() as unknown as Promise<IReview | null>;
  }

  async count(filter: FilterQuery<IReview> = {}): Promise<number> {
    return this.model.countDocuments(filter);
  }

  async exists(filter: FilterQuery<IReview>): Promise<boolean> {
    return (await this.model.exists(filter)) !== null;
  }

  /** Count and average rating of one product's reviews, read from the reviews themselves. */
  async ratingStats(productId: string): Promise<{ totalReviews: number; averageRating: number }> {
    const [row] = await this.model.aggregate<{ total: number; average: number }>([
      { $match: { product: new mongoose.Types.ObjectId(productId) } },
      { $group: { _id: null, total: { $sum: 1 }, average: { $avg: "$rating" } } },
    ]);
    return {
      totalReviews: row?.total ?? 0,
      averageRating: row ? Number(row.average.toFixed(2)) : 0,
    };
  }
}
