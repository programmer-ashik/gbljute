import { ClientSession, Model, FilterQuery, UpdateQuery } from "mongoose";
import { IOrder } from "../models/order.model.js";

export class OrderRepository {
  constructor(private model: Model<IOrder>) {}

  async findById(id: string): Promise<IOrder | null> {
    return this.model
      .findById(id)
      .populate("user", "name email phone preferredLanguage")
      .populate("items.product", "name images sku")
      .lean() as unknown as Promise<IOrder | null>;
  }

  async findOne(filter: FilterQuery<IOrder>): Promise<IOrder | null> {
    return this.model.findOne(filter).lean() as unknown as Promise<IOrder | null>;
  }

  async findAll(
    filter: FilterQuery<IOrder> = {},
    options: any = {},
  ): Promise<IOrder[]> {
    const query = this.model.find(filter).populate("user", "name email phone preferredLanguage");
    if (options.sort) query.sort(options.sort);
    if (options.limit) query.limit(options.limit);
    if (options.skip) query.skip(options.skip);
    return query.lean() as unknown as Promise<IOrder[]>;
  }

  async create(
    data: Partial<IOrder>,
    session?: ClientSession,
  ): Promise<IOrder> {
    const [doc] = await this.model.create([data], session ? { session } : undefined);
    return doc.toObject() as IOrder;
  }

  async update(
    id: string,
    data: UpdateQuery<IOrder>,
    options: { session?: ClientSession } = {},
  ): Promise<IOrder | null> {
    return this.model
      .findByIdAndUpdate(id, data, { new: true, session: options.session })
      .populate("user", "name email phone preferredLanguage")
      .lean() as unknown as Promise<IOrder | null>;
  }

  async delete(id: string): Promise<IOrder | null> {
    return this.model
      .findByIdAndDelete(id)
      .lean() as unknown as Promise<IOrder | null>;
  }

  async count(filter: FilterQuery<IOrder> = {}): Promise<number> {
    return this.model.countDocuments(filter);
  }

  async exists(filter: FilterQuery<IOrder>): Promise<boolean> {
    return (await this.model.exists(filter)) !== null;
  }
}
