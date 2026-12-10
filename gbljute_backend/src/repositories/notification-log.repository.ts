import { Model, FilterQuery, UpdateQuery } from "mongoose";
import { INotificationLog } from "../models/notification-log.model.js";

export class NotificationLogRepository {
  constructor(private model: Model<INotificationLog>) {}

  async findById(id: string): Promise<INotificationLog | null> {
    return this.model
      .findById(id)
      .lean() as unknown as Promise<INotificationLog | null>;
  }

  async findOne(
    filter: FilterQuery<INotificationLog>,
  ): Promise<INotificationLog | null> {
    return this.model
      .findOne(filter)
      .lean() as unknown as Promise<INotificationLog | null>;
  }

  async findAll(
    filter: FilterQuery<INotificationLog> = {},
    options: any = {},
  ): Promise<INotificationLog[]> {
    const query = this.model.find(filter);
    if (options.sort) query.sort(options.sort);
    if (options.limit) query.limit(options.limit);
    if (options.skip) query.skip(options.skip);
    return query.lean() as unknown as Promise<INotificationLog[]>;
  }

  async create(data: Partial<INotificationLog>): Promise<INotificationLog> {
    const doc = await this.model.create(data);
    return doc.toObject() as INotificationLog;
  }

  async update(
    id: string,
    data: UpdateQuery<INotificationLog>,
  ): Promise<INotificationLog | null> {
    return this.model
      .findByIdAndUpdate(id, data, { new: true })
      .lean() as unknown as Promise<INotificationLog | null>;
  }

  async delete(id: string): Promise<INotificationLog | null> {
    return this.model
      .findByIdAndDelete(id)
      .lean() as unknown as Promise<INotificationLog | null>;
  }

  async count(filter: FilterQuery<INotificationLog> = {}): Promise<number> {
    return this.model.countDocuments(filter);
  }

  async exists(filter: FilterQuery<INotificationLog>): Promise<boolean> {
    return (await this.model.exists(filter)) !== null;
  }
}
