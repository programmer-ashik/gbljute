import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { quotationService } from "../services/quotation.service.js";
import { param } from "../utils/params.js";
import { ApiError } from "../utils/api-error.js";
import { canSeePrices } from "../utils/price-access.js";

const canOverride = (req: Request) => req.user?.role === "admin" || req.user?.role === "super_admin";

export class QuotationController {
  list = asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const data = await quotationService.list({ page, limit, status, search });
    res.status(200).json({ success: true, data });
  });

  listMine = asyncHandler(async (req: Request, res: Response) => {
    const email = req.user?.email;
    const id = req.user?.id;
    if (!email || !id) throw new ApiError(401, "Unauthorized");
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const data = await quotationService.listMine({ id, email }, { page, limit });
    res.status(200).json({ success: true, data });
  });

  getById = asyncHandler(async (req: Request, res: Response) => {
    const data = await quotationService.getById(param(req, "id"));
    if (!req.user) throw new ApiError(401, "Unauthorized");
    quotationService.assertAccess(data, req.user);
    res.status(200).json({ success: true, data });
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user?.id) throw new ApiError(401, "Unauthorized");
    const data = await quotationService.create({
      ...req.body,
      createdBy: req.user.id,
    }, canOverride(req));
    res.status(201).json({ success: true, data });
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const existing = await quotationService.getById(param(req, "id"));
    if (!canOverride(req)) {
      quotationService.assertAccess(existing, req.user);
      if (existing.status !== "draft") {
        throw new ApiError(400, "Only draft quotations can be updated");
      }
    }
    const data = await quotationService.update(param(req, "id"), req.body, canOverride(req));
    res.status(200).json({ success: true, data });
  });

  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const data = await quotationService.updateStatus(
      param(req, "id"),
      req.body.status,
      req.user?.id,
    );
    res.status(200).json({ success: true, data });
  });

  submit = asyncHandler(async (req: Request, res: Response) => {
    const data = await quotationService.submit(param(req, "id"), req.user);
    res.status(200).json({ success: true, data });
  });

  send = asyncHandler(async (req: Request, res: Response) => {
    const data = await quotationService.send(param(req, "id"), req.body?.message);
    res.status(200).json({ success: true, data });
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    const data = await quotationService.remove(param(req, "id"));
    res.status(200).json({ success: true, data });
  });

  preview = asyncHandler(async (req: Request, res: Response) => {
    if (!(await canSeePrices(req.user))) {
      throw new ApiError(403, "Prices are shown once your trade account is approved.", "BUYER_NOT_APPROVED");
    }
    const buffer = await quotationService.previewPdf(req.body, canOverride(req));
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="quotation-preview.pdf"');
    res.send(buffer);
  });

  pdf = asyncHandler(async (req: Request, res: Response) => {
    const { buffer, quotation } = await quotationService.pdfBuffer(param(req, "id"), req.user);
    // Until the admin has priced and sent it, the PDF holds system prices: approved buyers only.
    if (!["sent", "approved"].includes(quotation.status) && !(await canSeePrices(req.user))) {
      throw new ApiError(403, "Your quotation PDF is available once we have sent you our prices.", "BUYER_NOT_APPROVED");
    }
    const inline = req.query.inline === "1" || req.query.preview === "1";
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `${inline ? "inline" : "attachment"}; filename="${quotation.quotationNumber}.pdf"`,
    );
    res.send(buffer);
  });
}

export const quotationController = new QuotationController();
