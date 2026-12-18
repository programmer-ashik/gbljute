import bcrypt from "bcryptjs";
import { FilterQuery } from "mongoose";
import { UserRepository } from "../repositories/user.repository.js";
import { ApiError } from "../utils/api-error.js";
import { generateTokenPair, verifyRefreshToken } from "../utils/jwt.js";
import {
  IUser,
  UserRole,
  PreferredLanguage,
  DateFormat,
  CurrencyCode,
} from "../models/user.model.js";
import { emailService } from "./email.service.js";

const toPlainUser = (user: IUser): Record<string, unknown> => {
  if (
    user &&
    typeof user === "object" &&
    "toObject" in user &&
    typeof (user as { toObject?: unknown }).toObject === "function"
  ) {
    return (user as { toObject: () => Record<string, unknown> }).toObject();
  }

  const nested = (user as { _doc?: Record<string, unknown> })._doc;
  if (nested) {
    return { ...nested };
  }

  return { ...(user as unknown as Record<string, unknown>) };
};

const omitPassword = (user: IUser) => {
  const { password: _password, ...safeUser } = toPlainUser(user);
  void _password;
  return safeUser;
};

export class UserService {
  constructor(private userRepo: UserRepository) {}

  async register(data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    companyName?: string;
    country?: string;
    vatNumber?: string;
    eoriNumber?: string;
  }) {
    const existing = await this.userRepo.exists({ email: data.email });
    if (existing) {
      throw new ApiError(409, "Email already registered", "EMAIL_EXISTS");
    }

    const user = await this.userRepo.create({
      ...data,
      vatNumber: data.vatNumber || undefined,
      eoriNumber: data.eoriNumber || undefined,
      role: "customer",
      // New trade buyers see prices only after an admin approves them.
      buyerStatus: "pending",
    });

    void emailService
      .sendBuyerRegistrationToAdmin({
        name: user.name,
        email: user.email,
        companyName: user.companyName,
        country: user.country,
        vatNumber: user.vatNumber,
        eoriNumber: user.eoriNumber,
        phone: user.phone,
      })
      .catch(() => undefined);

    return omitPassword(user);
  }

  async login(email: string, password: string) {
    const user = await this.userRepo.findByEmailWithPassword(email);
    if (!user || !user.isActive) {
      throw new ApiError(401, "Invalid credentials", "INVALID_CREDENTIALS");
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw new ApiError(401, "Invalid credentials", "INVALID_CREDENTIALS");
    }

    const tokens = generateTokenPair(
      String(user._id),
      user.role,
      user.tokenVersion ?? 0,
    );

    return {
      user: omitPassword(user),
      token: tokens.accessToken,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async refreshTokens(refreshToken: string) {
    const payload = verifyRefreshToken(refreshToken);
    const user = await this.userRepo.findById(payload.sub);

    if (!user || !user.isActive) {
      throw new ApiError(401, "Unauthorized", "UNAUTHORIZED");
    }

    if ((payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new ApiError(401, "Token is no longer valid", "UNAUTHORIZED");
    }

    const tokens = generateTokenPair(
      String(user._id),
      user.role,
      user.tokenVersion ?? 0,
    );
    return {
      token: tokens.accessToken,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async getUserById(id: string) {
    const user = await this.userRepo.findById(id);
    if (!user) {
      throw new ApiError(404, "User not found");
    }
    return omitPassword(user);
  }

  async getAllUsers(query: {
    page?: number;
    limit?: number;
    search?: string;
    role?: UserRole;
    isActive?: boolean;
    buyerStatus?: "pending" | "approved" | "rejected";
  } = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const filter: FilterQuery<IUser> = {};
    if (query.role) filter.role = query.role;
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    if (query.buyerStatus === "approved") {
      // Accounts from before the price lock have no status and count as approved.
      filter.role = query.role ?? "customer";
      filter.buyerStatus = { $in: ["approved", null] };
    } else if (query.buyerStatus) {
      filter.buyerStatus = query.buyerStatus;
    }
    if (query.search?.trim()) {
      const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }, { companyName: regex }, { vatNumber: regex }];
    }
    const [users, total] = await Promise.all([
      this.userRepo.findAll(filter, { skip, limit, sort: { createdAt: -1 } }),
      this.userRepo.count(filter),
    ]);

    return {
      data: users.map((user) => omitPassword(user)),
      total,
      page,
      limit,
    };
  }

  async updateUser(
    id: string,
    data: Partial<{
      name: string;
      phone: string;
      isActive: boolean;
      role: UserRole;
      preferredLanguage: PreferredLanguage;
      timezone: string;
      dateFormat: DateFormat;
      currency: CurrencyCode;
      taxId: string;
    }>,
  ) {
    const user = await this.userRepo.update(id, data);
    if (!user) {
      throw new ApiError(404, "User not found");
    }
    return omitPassword(user);
  }

  async setBuyerStatus(
    id: string,
    body: { status: "approved" | "rejected"; note?: string },
    reviewerId: string,
  ) {
    const user = await this.userRepo.update(id, {
      buyerStatus: body.status,
      buyerReviewNote: body.note || undefined,
      buyerReviewedAt: new Date(),
      buyerReviewedBy: reviewerId as unknown as IUser["buyerReviewedBy"],
    });
    if (!user) {
      throw new ApiError(404, "User not found");
    }
    void emailService
      .sendBuyerDecision({
        to: user.email,
        name: user.name,
        status: body.status,
        note: body.note,
        language: user.preferredLanguage,
      })
      .catch(() => undefined);
    return omitPassword(user);
  }

  async deleteUser(id: string) {
    const user = await this.userRepo.delete(id);
    if (!user) {
      throw new ApiError(404, "User not found");
    }
  }
}
