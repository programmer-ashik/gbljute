import { Model, FilterQuery, UpdateQuery } from "mongoose";
import { IUser } from "../models/user.model.js";

export class UserRepository {
  constructor(private model: Model<IUser>) {}

  async findById(id: string): Promise<IUser | null> {
    return this.model.findById(id).lean() as unknown as Promise<IUser | null>;
  }

  async findOne(filter: FilterQuery<IUser>): Promise<IUser | null> {
    return this.model.findOne(filter).lean() as unknown as Promise<IUser | null>;
  }

  async findAll(
    filter: FilterQuery<IUser> = {},
    options: any = {},
  ): Promise<IUser[]> {
    const query = this.model.find(filter);
    if (options.sort) query.sort(options.sort);
    if (options.limit) query.limit(options.limit);
    if (options.skip) query.skip(options.skip);
    return query.lean() as unknown as Promise<IUser[]>;
  }

  async create(data: Partial<IUser>): Promise<IUser> {
    const doc = await this.model.create(data);
    return doc.toObject() as IUser;
  }

  async update(
    id: string,
    data: UpdateQuery<IUser>,
  ): Promise<IUser | null> {
    return this.model
      .findByIdAndUpdate(id, data, { new: true })
      .lean() as unknown as Promise<IUser | null>;
  }

  async delete(id: string): Promise<IUser | null> {
    return this.model
      .findByIdAndDelete(id)
      .lean() as unknown as Promise<IUser | null>;
  }

  async count(filter: FilterQuery<IUser> = {}): Promise<number> {
    return this.model.countDocuments(filter);
  }

  async exists(filter: FilterQuery<IUser>): Promise<boolean> {
    return (await this.model.exists(filter)) !== null;
  }

  /** Includes the password hash and two-factor secrets: never return this to a client. */
  async findWithSecrets(id: string): Promise<IUser | null> {
    return this.model
      .findById(id)
      .select(
        "+password +twoFactorSecret +twoFactorPendingSecret +twoFactorRecoveryCodes +twoFactorLastStep +twoFactorFailures +twoFactorLockedUntil",
      )
      .lean() as unknown as Promise<IUser | null>;
  }

  /** Conditional update, for one-time values (recovery codes, used TOTP steps). */
  async updateWhere(filter: FilterQuery<IUser>, data: UpdateQuery<IUser>): Promise<IUser | null> {
    return this.model
      .findOneAndUpdate(filter, data, { new: true })
      .lean() as unknown as Promise<IUser | null>;
  }

  async findByEmailWithPassword(email: string): Promise<IUser | null> {
    return this.model
      .findOne({ email })
      .select("+password")
      .lean() as unknown as Promise<IUser | null>;
  }
}
