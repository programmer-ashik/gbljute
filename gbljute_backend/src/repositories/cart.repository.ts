import { ClientSession, Model, FilterQuery, UpdateQuery } from "mongoose";
import { ICart } from "../models/cart.model.js";

export class CartRepository {
  constructor(private model: Model<ICart>) {}

  async findById(id: string): Promise<ICart | null> {
    return this.model
      .findById(id)
      .populate("user", "name email phone marketingEmailsEnabled preferredLanguage")
      .populate("items.product", "name images sku")
      .lean() as unknown as Promise<ICart | null>;
  }

  async findOne(filter: FilterQuery<ICart>): Promise<ICart | null> {
    return this.model.findOne(filter).lean() as unknown as Promise<ICart | null>;
  }

  async findAll(
    filter: FilterQuery<ICart> = {},
    options: any = {},
  ): Promise<ICart[]> {
    const query = this.model.find(filter);
    if (options.populate) {
      for (const item of options.populate) {
        query.populate(item);
      }
    }
    if (options.sort) query.sort(options.sort);
    if (options.limit) query.limit(options.limit);
    if (options.skip) query.skip(options.skip);
    return query.lean() as unknown as Promise<ICart[]>;
  }

  async create(data: Partial<ICart>): Promise<ICart> {
    const doc = await this.model.create(data);
    return doc.toObject() as ICart;
  }

  async update(
    id: string,
    data: UpdateQuery<ICart>,
    options: { session?: ClientSession } = {},
  ): Promise<ICart | null> {
    return this.model
      .findByIdAndUpdate(id, data, { new: true, session: options.session })
      .lean() as unknown as Promise<ICart | null>;
  }

  async delete(id: string): Promise<ICart | null> {
    return this.model
      .findByIdAndDelete(id)
      .lean() as unknown as Promise<ICart | null>;
  }

  async count(filter: FilterQuery<ICart> = {}): Promise<number> {
    return this.model.countDocuments(filter);
  }

  async exists(filter: FilterQuery<ICart>): Promise<boolean> {
    return (await this.model.exists(filter)) !== null;
  }

  async getAbandonedCartsOlderThan(hours: number): Promise<ICart[]> {
    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - hours);

    return this.model
      .find({
        lastActivity: { $lt: cutoffTime },
        isAbandoned: false,
        "items.0": { $exists: true },
      })
      .populate("user", "name email phone marketingEmailsEnabled preferredLanguage")
      .populate("items.product", "name images sku")
      .lean() as unknown as Promise<ICart[]>;
  }

  async markAsAbandoned(id: string): Promise<ICart | null> {
    return this.model
      .findByIdAndUpdate(id, { isAbandoned: true }, { new: true })
      .lean() as unknown as Promise<ICart | null>;
  }

  async findForAbandonedReminder(
    hours: number,
    remindersSent: number,
  ): Promise<ICart[]> {
    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - hours);

    return this.model
      .find({
        lastActivity: { $lt: cutoffTime },
        abandonedRemindersSent: remindersSent,
        "items.0": { $exists: true },
      })
      .populate("items.product")
      .lean() as unknown as Promise<ICart[]>;
  }
}
