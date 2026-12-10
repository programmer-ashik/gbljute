import { ClientSession, Model, FilterQuery, UpdateQuery } from "mongoose";
import { IStockHistory } from "../models/stock-history.model.js";

export class StockHistoryRepository {
  constructor(private model: Model<IStockHistory>) {}

  async findById(id: string): Promise<IStockHistory | null> {
    return this.model
      .findById(id)
      .lean() as unknown as Promise<IStockHistory | null>;
  }

  async findOne(
    filter: FilterQuery<IStockHistory>,
  ): Promise<IStockHistory | null> {
    return this.model
      .findOne(filter)
      .lean() as unknown as Promise<IStockHistory | null>;
  }

  async findAll(
    filter: FilterQuery<IStockHistory> = {},
    options: any = {},
  ): Promise<IStockHistory[]> {
    const query = this.model.find(filter);
    if (options.sort) query.sort(options.sort);
    if (options.limit) query.limit(options.limit);
    if (options.skip) query.skip(options.skip);
    return query.lean() as unknown as Promise<IStockHistory[]>;
  }

  async create(
    data: Partial<IStockHistory>,
    session?: ClientSession,
  ): Promise<IStockHistory> {
    const [doc] = await this.model.create(
      [data],
      session ? { session } : undefined,
    );
    return doc.toObject() as IStockHistory;
  }

  async update(
    id: string,
    data: UpdateQuery<IStockHistory>,
  ): Promise<IStockHistory | null> {
    return this.model
      .findByIdAndUpdate(id, data, { new: true })
      .lean() as unknown as Promise<IStockHistory | null>;
  }

  async delete(id: string): Promise<IStockHistory | null> {
    return this.model
      .findByIdAndDelete(id)
      .lean() as unknown as Promise<IStockHistory | null>;
  }

  async count(filter: FilterQuery<IStockHistory> = {}): Promise<number> {
    return this.model.countDocuments(filter);
  }

  async exists(filter: FilterQuery<IStockHistory>): Promise<boolean> {
    return (await this.model.exists(filter)) !== null;
  }
}
