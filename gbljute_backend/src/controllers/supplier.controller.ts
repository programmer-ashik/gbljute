import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { supplierService } from "../services/supplier.service.js";
import { priceRequestService } from "../services/price-request.service.js";
import type { PriceRequestStatus } from "../models/price-request.model.js";
import { param } from "../utils/params.js";

const ok = (res: Response, data: unknown, status = 200) => res.status(status).json({ success: true, data });

/** Factories and price requests: purchase-side data, admin only (permission "suppliers"). */
export class SupplierController {
  list = asyncHandler(async (req: Request, res: Response) => {
    ok(res, await supplierService.list(req.query.search as string | undefined));
  });
  create = asyncHandler(async (req: Request, res: Response) => ok(res, await supplierService.create(req.body), 201));
  update = asyncHandler(async (req: Request, res: Response) => ok(res, await supplierService.update(param(req, "id"), req.body)));
  remove = asyncHandler(async (req: Request, res: Response) => ok(res, await supplierService.remove(param(req, "id"))));

  listRequests = asyncHandler(async (req: Request, res: Response) => {
    const query = req.query as unknown as { page: number; limit: number; status?: PriceRequestStatus; search?: string };
    ok(res, await priceRequestService.list(query));
  });
  productOptions = asyncHandler(async (req: Request, res: Response) => {
    const query = req.query as unknown as { search?: string; category?: string; limit: number };
    ok(res, await priceRequestService.productOptions(query));
  });
  getRequest = asyncHandler(async (req: Request, res: Response) => ok(res, await priceRequestService.get(param(req, "id"))));
  createRequest = asyncHandler(async (req: Request, res: Response) =>
    ok(res, await priceRequestService.create(req.body, req.user?.id), 201));
  updateRequest = asyncHandler(async (req: Request, res: Response) =>
    ok(res, await priceRequestService.update(param(req, "id"), req.body)));
  setStatus = asyncHandler(async (req: Request, res: Response) =>
    ok(res, await priceRequestService.setStatus(param(req, "id"), req.body.status)));
  removeRequest = asyncHandler(async (req: Request, res: Response) => ok(res, await priceRequestService.remove(param(req, "id"))));

  excel = asyncHandler(async (req: Request, res: Response) => {
    const { buffer, fileName } = await priceRequestService.excel(param(req, "id"), String(req.query.supplier));
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send(buffer);
  });
}

export const supplierController = new SupplierController();
