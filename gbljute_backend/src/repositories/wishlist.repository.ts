import { Model, FilterQuery, UpdateQuery } from "mongoose";
import { IWishlist } from "../models/wishlist.model.js";

export class WishlistRepository {
  constructor(private model: Model<IWishlist>) {}

  async findById(id: string): Promise<IWishlist | null> {
    return this.model
      .findById(id)
      .populate("user", "name email phone")
      .populate("products", "name images sku")
      .lean() as unknown as Promise<IWishlist | null>;
  }

  async findOne(filter: FilterQuery<IWishlist>): Promise<IWishlist | null> {
    return this.model
      .findOne(filter)
      .lean() as unknown as Promise<IWishlist | null>;
  }

  async findAll(
    filter: FilterQuery<IWishlist> = {},
    options: any = {},
  ): Promise<IWishlist[]> {
    const query = this.model.find(filter);
    if (options.populate) {
      for (const item of options.populate) {
        query.populate(item);
      }
    }
    if (options.sort) query.sort(options.sort);
    if (options.limit) query.limit(options.limit);
    if (options.skip) query.skip(options.skip);
    return query.lean() as unknown as Promise<IWishlist[]>;
  }

  async create(data: Partial<IWishlist>): Promise<IWishlist> {
    const doc = await this.model.create(data);
    return doc.toObject() as IWishlist;
  }

  async update(
    id: string,
    data: UpdateQuery<IWishlist>,
  ): Promise<IWishlist | null> {
    return this.model
      .findByIdAndUpdate(id, data, { new: true })
      .lean() as unknown as Promise<IWishlist | null>;
  }

  async delete(id: string): Promise<IWishlist | null> {
    return this.model
      .findByIdAndDelete(id)
      .lean() as unknown as Promise<IWishlist | null>;
  }

  async count(filter: FilterQuery<IWishlist> = {}): Promise<number> {
    return this.model.countDocuments(filter);
  }

  async exists(filter: FilterQuery<IWishlist>): Promise<boolean> {
    return (await this.model.exists(filter)) !== null;
  }
}
