import type { Request, Response } from "express";
import { forBuyer } from "../utils/quotation-view.js";
import { asyncHandler } from "../utils/async-handler.js";
import { quotationService } from "../services/quotation.service.js";
import { param } from "../utils/params.js";
import { ApiError } from "../utils/api-error.js";
import { canSeePrices } from "../utils/price-access.js";
import { hasPermission } from "../utils/permissions.js";
import { PRICED_STATUSES } from "../utils/quotation-workflow.js";
import { quotationWorkflowService } from "../services/quotation-workflow.service.js";
import { workflowActor } from "./quotation-workflow.controller.js";

/** Staff with quotation rights may change prices and any quotation. */
const canOverride = (req: Request) => hasPermission(req.user, "quotations:edit");
/** The signed-in user plus what their staff role allows. */
const actor = async (req: Request) =>
  req.user && {
    ...req.user,
    canViewAll: await hasPermission(req.user, "quotations:view"),
    canEdit: await hasPermission(req.user, "quotations:edit"),
  };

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
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).json({ success: true, data: forBuyer(data) });
  });

  getById = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw new ApiError(401, "Unauthorized");
    const data = await quotationService.getById(param(req, "id"));
    const viewer = await actor(req);
    quotationService.assertAccess(data, viewer);
    await quotationWorkflowService.expireIfDue(data);
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).json({ success: true, data: viewer?.canViewAll ? data : forBuyer(data) });
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user?.id) throw new ApiError(401, "Unauthorized");
    const data = await quotationService.create({
      ...req.body,
      createdBy: req.user.id,
    }, await canOverride(req));
    res.status(201).json({ success: true, data: (await canOverride(req)) ? data : forBuyer(data) });
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const existing = await quotationService.getById(param(req, "id"));
    const override = await canOverride(req);
    if (!override) {
      quotationService.assertAccess(existing, await actor(req));
      if (existing.status !== "draft") {
        throw new ApiError(400, "Only draft quotations can be updated");
      }
    }
    const data = await quotationService.update(param(req, "id"), req.body, override);
    res.status(200).json({ success: true, data: override ? data : forBuyer(data) });
  });

  setLinePrice = asyncHandler(async (req: Request, res: Response) => {
    const data = await quotationService.setLinePrice(
      param(req, "id"),
      Number(req.params.index),
      req.body.unitPrice,
      req.body.lineId,
    );
    res.status(200).json({ success: true, data });
  });

  /** Staff move the quotation along the pipeline (rules in utils/quotation-workflow.ts). */
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const data = await quotationWorkflowService.setStatus(param(req, "id"), await workflowActor(req), req.body.status, req.body.note);
    res.status(200).json({ success: true, data });
  });

  submit = asyncHandler(async (req: Request, res: Response) => {
    const viewer = await actor(req);
    const data = await quotationService.submit(param(req, "id"), viewer);
    res.status(200).json({ success: true, data: viewer?.canViewAll ? data : forBuyer(data) });
  });

  /** Older "send" button: sends the current prices as a new offer version. */
  send = asyncHandler(async (req: Request, res: Response) => {
    const data = await quotationWorkflowService.sendQuote(param(req, "id"), await workflowActor(req), { message: req.body?.message });
    res.status(200).json({ success: true, data: data.quotation, emailed: data.emailed, version: data.version });
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    const data = await quotationService.remove(param(req, "id"));
    res.status(200).json({ success: true, data });
  });

  preview = asyncHandler(async (req: Request, res: Response) => {
    if (!(await canSeePrices(req.user))) {
      throw new ApiError(403, "Prices are shown once your trade account is approved.", "BUYER_NOT_APPROVED");
    }
    const buffer = await quotationService.previewPdf(req.body, await canOverride(req));
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="quotation-preview.pdf"');
    res.send(buffer);
  });

  pdf = asyncHandler(async (req: Request, res: Response) => {
    const { buffer, quotation } = await quotationService.pdfBuffer(param(req, "id"), await actor(req));
    // Until the admin has priced and sent it, the PDF holds system prices: approved buyers only.
    if (!PRICED_STATUSES.has(quotation.status) && !(await canSeePrices(req.user))) {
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
