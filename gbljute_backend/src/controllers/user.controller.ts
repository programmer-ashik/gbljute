import { Request, Response } from "express";
import { UserService } from "../services/user.service.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { param } from "../utils/params.js";
import { assertCanManageUser } from "../utils/user-guard.js";
import { setAuthCookies, clearAuthCookies } from "../utils/cookie.util.js";
import { env } from "../config/env.js";
import { getPermissions } from "../utils/permissions.js";
import { isAllowedOrigin } from "../utils/cors.util.js";
import { staffRoleService } from "../services/staff-role.service.js";
import type { UserRole } from "../models/user.model.js";
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  updateMeSchema,
  updateUserSchema,
  getUsersQuerySchema,
  buyerStatusSchema,
  inviteStaffSchema,
  acceptInviteSchema,
  inviteTokenQuerySchema,
  twoFactorLoginSchema,
  twoFactorCodeSchema,
  twoFactorDisableSchema,
} from "../validations/user.validation.js";

/** Adds the account's admin permissions, so the admin panel can show only what is allowed. */
const withPermissions = async <T extends { user?: Record<string, unknown> }>(data: T): Promise<T> => {
  const user = data.user;
  if (!user) return data;
  const permissions = await getPermissions({
    role: user.role as UserRole,
    staffRoleId: user.staffRole ? String(user.staffRole) : null,
  });
  return { ...data, user: { ...user, permissions } };
};

/** Invitation links point at the admin panel the request came from (if allowed). */
const adminBaseUrl = (req: Request) => {
  const origin = req.get("origin");
  if (origin && isAllowedOrigin(origin)) return origin;
  if (env.ADMIN_APP_URL) return env.ADMIN_APP_URL;
  throw new ApiError(400, "Set ADMIN_APP_URL on the server so invitation links can be built.", "ADMIN_URL_MISSING");
};

const requireUser = (req: Request) => {
  if (!req.user) throw new ApiError(401, "Unauthorized");
  return req.user;
};

export class UserController {
  constructor(private userService: UserService) {}

  register = asyncHandler(async (req: Request, res: Response) => {
    const validated = registerSchema.parse({ body: req.body }).body;
    const user = await this.userService.register(validated);
    res.status(201).json({ success: true, data: user });
  });

  login = asyncHandler(async (req: Request, res: Response) => {
    const validated = loginSchema.parse({ body: req.body }).body;
    const data = await this.userService.login(validated.email, validated.password);
    if ("twoFactorRequired" in data) {
      // No cookies yet: the second step issues the session.
      res.status(200).json({ success: true, data });
      return;
    }
    setAuthCookies(res, {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    res.status(200).json({ success: true, data: await withPermissions(data) });
  });

  loginTwoFactor = asyncHandler(async (req: Request, res: Response) => {
    const { challengeToken, code } = twoFactorLoginSchema.parse({ body: req.body }).body;
    const data = await this.userService.completeTwoFactorLogin(challengeToken, code);
    setAuthCookies(res, { accessToken: data.accessToken, refreshToken: data.refreshToken });
    res.status(200).json({ success: true, data: await withPermissions(data) });
  });

  twoFactorStatus = asyncHandler(async (req: Request, res: Response) => {
    const data = await this.userService.getTwoFactorStatus(requireUser(req).id);
    res.status(200).json({ success: true, data });
  });

  twoFactorSetup = asyncHandler(async (req: Request, res: Response) => {
    const data = await this.userService.startTwoFactorSetup(requireUser(req).id);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ success: true, data });
  });

  twoFactorEnable = asyncHandler(async (req: Request, res: Response) => {
    const { code } = twoFactorCodeSchema.parse({ body: req.body }).body;
    const data = await this.userService.enableTwoFactor(requireUser(req).id, code);
    // Other sessions were signed out; this one continues with fresh tokens.
    setAuthCookies(res, { accessToken: data.accessToken, refreshToken: data.refreshToken });
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ success: true, data: await withPermissions(data) });
  });

  twoFactorDisable = asyncHandler(async (req: Request, res: Response) => {
    const { password, code } = twoFactorDisableSchema.parse({ body: req.body }).body;
    const data = await this.userService.disableTwoFactor(requireUser(req).id, password, code);
    setAuthCookies(res, { accessToken: data.accessToken, refreshToken: data.refreshToken });
    res.status(200).json({ success: true, data: await withPermissions(data) });
  });

  twoFactorRecoveryCodes = asyncHandler(async (req: Request, res: Response) => {
    const { code } = twoFactorCodeSchema.parse({ body: req.body }).body;
    const data = await this.userService.regenerateRecoveryCodes(requireUser(req).id, code);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ success: true, data });
  });

  resetTwoFactor = asyncHandler(async (req: Request, res: Response) => {
    const actor = requireUser(req);
    if (actor.role !== "super_admin") {
      throw new ApiError(403, "Only a super admin can reset two-factor sign-in", "FORBIDDEN");
    }
    if (param(req, "id") === actor.id) {
      throw new ApiError(400, "Use your own security settings to change your two-factor sign-in", "SELF_RESET");
    }
    await assertCanManageUser(actor, param(req, "id"), { kind: "update" });
    const user = await this.userService.resetTwoFactor(param(req, "id"));
    res.status(200).json({ success: true, data: user });
  });

  inviteStaff = asyncHandler(async (req: Request, res: Response) => {
    const actor = requireUser(req);
    const body = inviteStaffSchema.parse({ body: req.body }).body;
    const roleName = await staffRoleService.assertAssignable(actor, body.staffRoleId);
    const inviter = await this.userService.getUserById(actor.id);
    const data = await this.userService.inviteStaff(
      body,
      { id: actor.id, name: String(inviter.name ?? "") },
      adminBaseUrl(req),
      roleName,
    );
    res.status(201).json({ success: true, data });
  });

  resendInvite = asyncHandler(async (req: Request, res: Response) => {
    const actor = requireUser(req);
    await assertCanManageUser(actor, param(req, "id"), { kind: "update" });
    const inviter = await this.userService.getUserById(actor.id);
    const data = await this.userService.resendInvite(param(req, "id"), { name: String(inviter.name ?? "") }, adminBaseUrl(req));
    res.status(200).json({ success: true, data });
  });

  inviteInfo = asyncHandler(async (req: Request, res: Response) => {
    const { token } = inviteTokenQuerySchema.parse({ query: req.query }).query;
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ success: true, data: await this.userService.inviteInfo(token) });
  });

  acceptInvite = asyncHandler(async (req: Request, res: Response) => {
    const { token, password } = acceptInviteSchema.parse({ body: req.body }).body;
    res.status(200).json({ success: true, data: await this.userService.acceptInvite(token, password) });
  });

  refreshToken = asyncHandler(async (req: Request, res: Response) => {
    const fromBody = refreshTokenSchema.parse({ body: req.body ?? {} }).body
      .refreshToken;
    const refreshToken =
      fromBody || String(req.cookies?.[env.REFRESH_TOKEN_COOKIE_NAME] ?? "");
    if (!refreshToken) {
      throw new ApiError(401, "Refresh token is required", "UNAUTHORIZED");
    }
    const data = await this.userService.refreshTokens(refreshToken);
    setAuthCookies(res, {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    res.status(200).json({ success: true, data });
  });

  logout = asyncHandler(async (_req: Request, res: Response) => {
    clearAuthCookies(res);
    res.status(200).json({ success: true, message: "Logged out" });
  });

  getMe = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const user = await this.userService.getUserById(req.user.id);
    const { user: withPerms } = await withPermissions({ user });
    res.status(200).json({ success: true, data: withPerms });
  });

  updateMe = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const validated = updateMeSchema.parse({ body: req.body }).body;
    const user = await this.userService.updateUser(req.user.id, validated);
    res.status(200).json({ success: true, data: user });
  });

  getAllUsers = asyncHandler(async (req: Request, res: Response) => {
    const query = getUsersQuerySchema.parse({ query: req.query }).query;
    const users = await this.userService.getAllUsers(query);
    res.status(200).json({ success: true, data: users });
  });

  getUserById = asyncHandler(async (req: Request, res: Response) => {
    const user = await this.userService.getUserById(param(req, "id"));
    res.status(200).json({ success: true, data: user });
  });

  updateUser = asyncHandler(async (req: Request, res: Response) => {
    const validated = updateUserSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    await assertCanManageUser(req.user, param(req, "id"), {
      kind: "update",
      role: validated.role,
      isActive: validated.isActive,
    });
    const user = await this.userService.updateUser(param(req, "id"), validated);
    res.status(200).json({ success: true, data: user });
  });

  setBuyerStatus = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw new ApiError(401, "Unauthorized");
    const validated = buyerStatusSchema.parse({ params: req.params, body: req.body }).body;
    await assertCanManageUser(req.user, param(req, "id"), { kind: "update" });
    const user = await this.userService.setBuyerStatus(param(req, "id"), validated, req.user.id);
    res.status(200).json({ success: true, data: user });
  });

  deleteUser = asyncHandler(async (req: Request, res: Response) => {
    await assertCanManageUser(req.user, param(req, "id"), { kind: "delete" });
    await this.userService.deleteUser(param(req, "id"));
    res.status(204).json({ success: true });
  });
}
