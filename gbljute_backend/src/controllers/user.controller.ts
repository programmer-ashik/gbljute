import { Request, Response } from "express";
import { UserService } from "../services/user.service.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { param } from "../utils/params.js";
import { assertCanManageUser } from "../utils/user-guard.js";
import { setAuthCookies, clearAuthCookies } from "../utils/cookie.util.js";
import { env } from "../config/env.js";
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  updateMeSchema,
  updateUserSchema,
  getUsersQuerySchema,
  buyerStatusSchema,
} from "../validations/user.validation.js";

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
    setAuthCookies(res, {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    res.status(200).json({ success: true, data });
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
    res.status(200).json({ success: true, data: user });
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
