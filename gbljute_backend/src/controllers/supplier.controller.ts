import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { supplierService } from "../services/supplier.service.js";
import { priceRequestService } from "../services/price-request.service.js";
import { priceRequestReplyService as replies } from "../services/price-request-reply.service.js";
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
  listReplies = asyncHandler(async (req: Request, res: Response) => ok(res, await replies.list(param(req, "id"))));
  previewReply = asyncHandler(async (req: Request, res: Response) =>
    ok(res, await replies.preview(param(req, "id"), req.body.supplier, req.file!.buffer)));
  uploadReply = asyncHandler(async (req: Request, res: Response) =>
    ok(res, await replies.saveExcel(param(req, "id"), req.body.supplier, req.file!.buffer, req.file!.originalname, req.user?.id), 201));
  manualReply = asyncHandler(async (req: Request, res: Response) =>
    ok(res, await replies.saveManual(param(req, "id"), req.body.supplierId, req.body.lines, req.user?.id), 201));
  removeReply = asyncHandler(async (req: Request, res: Response) => ok(res, await replies.remove(param(req, "id"), param(req, "replyId"))));
  replyFile = asyncHandler(async (req: Request, res: Response) => {
    const { buffer, fileName } = await replies.file(param(req, "id"), param(req, "replyId"));
    const safe = fileName.replace(/[^\w.\- ]/g, "_");
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${safe}"`);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send(buffer);
  });
  saveChoices = asyncHandler(async (req: Request, res: Response) =>
    ok(res, await replies.saveChoices(param(req, "id"), req.body.choices, req.user?.id)));
  productCosts = asyncHandler(async (req: Request, res: Response) =>
    ok(res, await replies.costsForProduct(String(req.query.product))));
}

export const supplierController = new SupplierController();
