import crypto from "node:crypto";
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
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { env } from "../config/env.js";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  openSecret,
  otpauthUrl,
  sealSecret,
  verifyTotp,
} from "../utils/totp.js";

const SECRET_KEYS = [
  "password",
  "twoFactorSecret",
  "twoFactorPendingSecret",
  "twoFactorRecoveryCodes",
  "twoFactorLastStep",
  "twoFactorFailures",
  "twoFactorLockedUntil",
] as const;

const TWO_FACTOR_MAX_FAILURES = 5;
const TWO_FACTOR_LOCK_MS = 15 * 60 * 1000;
const CHALLENGE_TTL = "5m";

type ChallengePayload = { sub: string; type: "2fa"; tokenVersion: number };
type InvitePayload = { sub: string; type: "staff-invite"; tokenVersion: number };
const INVITE_TTL = "7d";
const STAFF_ROLE_VALUES: UserRole[] = ["admin", "super_admin", "vendor"];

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

/** Removes the password hash and every two-factor secret before data leaves the server. */
const omitPassword = (user: IUser) => {
  const safeUser = toPlainUser(user);
  for (const key of SECRET_KEYS) delete safeUser[key];
  return safeUser;
};

const isStaffRole = (role: UserRole) => role !== "customer";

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

    if (user.twoFactorEnabled) {
      // Password is right; no session until the second step succeeds.
      const payload: ChallengePayload = { sub: String(user._id), type: "2fa", tokenVersion: user.tokenVersion ?? 0 };
      const challengeToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: CHALLENGE_TTL });
      return { twoFactorRequired: true as const, challengeToken };
    }

    return this.issueSession(user);
  }

  /** Second sign-in step: a code from the authenticator app or a recovery code. */
  async completeTwoFactorLogin(challengeToken: string, code: string) {
    let payload: ChallengePayload;
    try {
      payload = jwt.verify(challengeToken, env.JWT_SECRET) as ChallengePayload;
    } catch {
      throw new ApiError(401, "The sign-in step expired. Sign in again.", "TWO_FACTOR_EXPIRED");
    }
    if (payload.type !== "2fa") throw new ApiError(401, "Invalid sign-in step", "UNAUTHORIZED");

    const user = await this.userRepo.findWithSecrets(payload.sub);
    if (!user || !user.isActive || !user.twoFactorEnabled || (user.tokenVersion ?? 0) !== payload.tokenVersion) {
      throw new ApiError(401, "The sign-in step expired. Sign in again.", "TWO_FACTOR_EXPIRED");
    }
    await this.verifySecondFactor(user, code);
    return this.issueSession(user);
  }

  private issueSession(user: IUser) {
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

  /* ------------------------------------------------------- two-factor sign-in */

  /**
   * Accepts a current authenticator code (each 30-second code works once) or an unused
   * recovery code (removed when used). Five wrong codes lock the second step for 15 minutes.
   */
  private async verifySecondFactor(user: IUser, code: string) {
    const id = String(user._id);
    if (user.twoFactorLockedUntil && user.twoFactorLockedUntil.getTime() > Date.now()) {
      throw new ApiError(429, "Too many wrong codes. Try again in 15 minutes.", "TWO_FACTOR_LOCKED");
    }
    const clean = code.trim();

    if (/^\d{6}$/.test(clean.replace(/\s/g, "")) && user.twoFactorSecret) {
      const step = verifyTotp(openSecret(user.twoFactorSecret), clean, user.twoFactorLastStep ?? -1);
      if (step !== null) {
        // Conditional write: a code cannot be used twice, even by two requests at once.
        const saved = await this.userRepo.updateWhere(
          { _id: id, $or: [{ twoFactorLastStep: { $exists: false } }, { twoFactorLastStep: { $lt: step } }] },
          { $set: { twoFactorLastStep: step, twoFactorFailures: 0 }, $unset: { twoFactorLockedUntil: 1 } },
        );
        if (saved) return "totp" as const;
      }
    } else if (clean.length >= 8) {
      const hash = hashRecoveryCode(clean);
      const saved = await this.userRepo.updateWhere(
        { _id: id, twoFactorRecoveryCodes: hash },
        { $pull: { twoFactorRecoveryCodes: hash }, $set: { twoFactorFailures: 0 }, $unset: { twoFactorLockedUntil: 1 } },
      );
      if (saved) return "recovery" as const;
    }

    const failures = (user.twoFactorFailures ?? 0) + 1;
    await this.userRepo.update(id, {
      $set: {
        twoFactorFailures: failures >= TWO_FACTOR_MAX_FAILURES ? 0 : failures,
        ...(failures >= TWO_FACTOR_MAX_FAILURES ? { twoFactorLockedUntil: new Date(Date.now() + TWO_FACTOR_LOCK_MS) } : {}),
      },
    });
    throw new ApiError(400, "That code is not valid. Check the time on your phone and try again.", "TWO_FACTOR_INVALID");
  }

  private async loadStaffWithSecrets(userId: string) {
    const user = await this.userRepo.findWithSecrets(userId);
    if (!user) throw new ApiError(404, "User not found");
    if (!isStaffRole(user.role)) {
      throw new ApiError(403, "Two-factor sign-in is for staff accounts", "FORBIDDEN");
    }
    return user;
  }

  async getTwoFactorStatus(userId: string) {
    const user = await this.loadStaffWithSecrets(userId);
    return {
      enabled: Boolean(user.twoFactorEnabled),
      enabledAt: user.twoFactorEnabledAt ?? null,
      recoveryCodesLeft: user.twoFactorRecoveryCodes?.length ?? 0,
    };
  }

  /** Step 1 of setup: a new secret, kept as "pending" until a code proves the app has it. */
  async startTwoFactorSetup(userId: string) {
    const user = await this.loadStaffWithSecrets(userId);
    if (user.twoFactorEnabled) {
      throw new ApiError(409, "Two-factor sign-in is already on", "TWO_FACTOR_ENABLED");
    }
    const secret = generateTotpSecret();
    await this.userRepo.update(userId, { $set: { twoFactorPendingSecret: sealSecret(secret) } });
    const url = otpauthUrl(secret, user.email);
    const qrDataUrl = await QRCode.toDataURL(url, { margin: 1, width: 220, errorCorrectionLevel: "M" });
    return { secret, otpauthUrl: url, qrDataUrl };
  }

  /** Step 2 of setup: switches 2FA on and signs out every other session. */
  async enableTwoFactor(userId: string, code: string) {
    const user = await this.loadStaffWithSecrets(userId);
    if (user.twoFactorEnabled) {
      throw new ApiError(409, "Two-factor sign-in is already on", "TWO_FACTOR_ENABLED");
    }
    if (!user.twoFactorPendingSecret) {
      throw new ApiError(400, "Start the setup again", "TWO_FACTOR_NO_SETUP");
    }
    const step = verifyTotp(openSecret(user.twoFactorPendingSecret), code);
    if (step === null) {
      throw new ApiError(400, "That code is not valid. Check the time on your phone and try again.", "TWO_FACTOR_INVALID");
    }
    const recoveryCodes = generateRecoveryCodes();
    const updated = await this.userRepo.update(userId, {
      $set: {
        twoFactorEnabled: true,
        twoFactorEnabledAt: new Date(),
        twoFactorSecret: user.twoFactorPendingSecret,
        twoFactorRecoveryCodes: recoveryCodes.map(hashRecoveryCode),
        twoFactorLastStep: step,
        twoFactorFailures: 0,
      },
      $unset: { twoFactorPendingSecret: 1, twoFactorLockedUntil: 1 },
      $inc: { tokenVersion: 1 },
    });
    if (!updated) throw new ApiError(404, "User not found");
    return { recoveryCodes, ...this.issueSession(updated) };
  }

  /** Turning 2FA off needs the password and a current code, then signs out other sessions. */
  async disableTwoFactor(userId: string, password: string, code: string) {
    const user = await this.loadStaffWithSecrets(userId);
    if (!user.twoFactorEnabled) {
      throw new ApiError(409, "Two-factor sign-in is already off", "TWO_FACTOR_DISABLED");
    }
    if (!(await bcrypt.compare(password, user.password))) {
      throw new ApiError(400, "The password is not correct", "INVALID_PASSWORD");
    }
    await this.verifySecondFactor(user, code);
    const updated = await this.userRepo.update(userId, {
      $set: { twoFactorEnabled: false },
      $unset: {
        twoFactorEnabledAt: 1,
        twoFactorSecret: 1,
        twoFactorPendingSecret: 1,
        twoFactorRecoveryCodes: 1,
        twoFactorLastStep: 1,
        twoFactorFailures: 1,
        twoFactorLockedUntil: 1,
      },
      $inc: { tokenVersion: 1 },
    });
    if (!updated) throw new ApiError(404, "User not found");
    return this.issueSession(updated);
  }

  async regenerateRecoveryCodes(userId: string, code: string) {
    const user = await this.loadStaffWithSecrets(userId);
    if (!user.twoFactorEnabled) {
      throw new ApiError(409, "Two-factor sign-in is off", "TWO_FACTOR_DISABLED");
    }
    await this.verifySecondFactor(user, code);
    const recoveryCodes = generateRecoveryCodes();
    await this.userRepo.update(userId, { $set: { twoFactorRecoveryCodes: recoveryCodes.map(hashRecoveryCode) } });
    return { recoveryCodes };
  }

  /** For a staff member who lost their phone: turns 2FA off and signs them out everywhere. */
  async resetTwoFactor(targetId: string) {
    const updated = await this.userRepo.update(targetId, {
      $set: { twoFactorEnabled: false },
      $unset: {
        twoFactorEnabledAt: 1,
        twoFactorSecret: 1,
        twoFactorPendingSecret: 1,
        twoFactorRecoveryCodes: 1,
        twoFactorLastStep: 1,
        twoFactorFailures: 1,
        twoFactorLockedUntil: 1,
      },
      $inc: { tokenVersion: 1 },
    });
    if (!updated) throw new ApiError(404, "User not found");
    return omitPassword(updated);
  }

  /* ------------------------------------------------------- staff invitations */

  private inviteUrl(baseUrl: string, user: IUser) {
    const payload: InvitePayload = { sub: String(user._id), type: "staff-invite", tokenVersion: user.tokenVersion ?? 0 };
    const token = jwt.sign(payload, env.JWT_SECRET, { expiresIn: INVITE_TTL });
    return `${baseUrl.replace(/\/$/, "")}/accept-invite?token=${encodeURIComponent(token)}`;
  }

  /**
   * Creates a staff account with an unusable random password and emails a one-time link
   * to choose one. Nobody ever sets or sees another person's password.
   */
  async inviteStaff(
    body: { name: string; email: string; staffRoleId: string },
    invitedBy: { id: string; name?: string },
    baseUrl: string,
    roleName?: string,
  ) {
    if (await this.userRepo.exists({ email: body.email })) {
      throw new ApiError(409, "An account with this email already exists. Change that account instead.", "EMAIL_EXISTS");
    }
    const user = await this.userRepo.create({
      name: body.name,
      email: body.email,
      password: crypto.randomBytes(32).toString("base64url"),
      role: "admin",
      staffRole: body.staffRoleId as unknown as IUser["staffRole"],
      invitedAt: new Date(),
      invitedBy: invitedBy.id as unknown as IUser["invitedBy"],
    });
    const emailed = await emailService.sendStaffInvite({
      to: user.email,
      name: user.name,
      invitedBy: invitedBy.name,
      roleName,
      url: this.inviteUrl(baseUrl, user),
    });
    return { user: omitPassword(user), emailed };
  }

  /** New link for someone who has not accepted yet; the old link stops working. */
  async resendInvite(userId: string, invitedBy: { name?: string }, baseUrl: string) {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new ApiError(404, "User not found");
    if (!user.invitedAt || user.invitationAcceptedAt) {
      throw new ApiError(400, "This account has no open invitation", "NO_OPEN_INVITE");
    }
    const updated = await this.userRepo.update(userId, { $inc: { tokenVersion: 1 }, $set: { invitedAt: new Date() } });
    if (!updated) throw new ApiError(404, "User not found");
    const emailed = await emailService.sendStaffInvite({
      to: updated.email,
      name: updated.name,
      invitedBy: invitedBy.name,
      url: this.inviteUrl(baseUrl, updated),
    });
    return { emailed };
  }

  private async openInvite(token: string) {
    let payload: InvitePayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET) as InvitePayload;
    } catch {
      throw new ApiError(400, "This invitation link has expired. Ask for a new one.", "INVITE_INVALID");
    }
    if (payload.type !== "staff-invite") throw new ApiError(400, "Invalid invitation link", "INVITE_INVALID");
    const user = await this.userRepo.findById(payload.sub);
    if (!user || !user.isActive || user.invitationAcceptedAt || (user.tokenVersion ?? 0) !== payload.tokenVersion) {
      throw new ApiError(400, "This invitation link is no longer valid. Ask for a new one.", "INVITE_INVALID");
    }
    return user;
  }

  async inviteInfo(token: string) {
    const user = await this.openInvite(token);
    return { name: user.name, email: user.email };
  }

  /** Sets the password once; the link and any old sessions stop working. */
  async acceptInvite(token: string, password: string) {
    const user = await this.openInvite(token);
    const hash = await bcrypt.hash(password, 12);
    // Conditional write so the same link cannot be used twice at once.
    const updated = await this.userRepo.updateWhere(
      { _id: user._id, invitationAcceptedAt: { $exists: false }, tokenVersion: user.tokenVersion ?? 0 },
      { $set: { password: hash, invitationAcceptedAt: new Date() }, $inc: { tokenVersion: 1 } },
    );
    if (!updated) throw new ApiError(400, "This invitation link is no longer valid. Ask for a new one.", "INVITE_INVALID");
    return { email: updated.email };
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
    staff?: boolean;
  } = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const filter: FilterQuery<IUser> = {};
    if (query.role) filter.role = query.role;
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    if (query.staff) filter.role = query.role ?? { $in: STAFF_ROLE_VALUES };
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
