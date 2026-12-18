import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { param } from "../utils/params.js";
import { staffRoleService } from "../services/staff-role.service.js";

const actor = (req: Request) => {
  if (!req.user) throw new ApiError(401, "Unauthorized");
  return req.user;
};

export const staffRoleController = {
  catalog: asyncHandler(async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: staffRoleService.catalog() });
  }),
  list: asyncHandler(async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await staffRoleService.list() });
  }),
  create: asyncHandler(async (req: Request, res: Response) => {
    res.status(201).json({ success: true, data: await staffRoleService.create(actor(req), req.body) });
  }),
  update: asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await staffRoleService.update(actor(req), param(req, "id"), req.body) });
  }),
  remove: asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await staffRoleService.remove(actor(req), param(req, "id")) });
  }),
  assign: asyncHandler(async (req: Request, res: Response) => {
    const data = await staffRoleService.assign(actor(req), param(req, "id"), req.body.staffRoleId ?? null);
    res.status(200).json({ success: true, data });
  }),
};
