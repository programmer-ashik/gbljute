import type { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { param } from "../utils/params.js";
import { hasPermission } from "../utils/permissions.js";
import { quotationWorkflowService as workflow, type WorkflowActor } from "../services/quotation-workflow.service.js";
import { forBuyer } from "../utils/quotation-view.js";

/** The signed-in user plus what their staff role allows on quotations. */
export const workflowActor = async (req: Request): Promise<WorkflowActor | null> =>
  req.user
    ? {
        id: req.user.id,
        role: req.user.role,
        email: req.user.email,
        canViewAll: await hasPermission(req.user, "quotations:view"),
        canEdit: await hasPermission(req.user, "quotations:edit"),
      }
    : null;

const ok = (res: Response, data: unknown, status = 200) => res.status(status).json({ success: true, data });
/** Staff who may see every quotation get the full record; buyers get their view of it. */
const view = (actor: WorkflowActor | null, data: unknown) => (actor?.canViewAll ? data : forBuyer(data));

export class QuotationWorkflowController {
  sendQuote = asyncHandler(async (req: Request, res: Response) => {
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.sendQuote(param(req, "id"), who, req.body)));
  });

  counter = asyncHandler(async (req: Request, res: Response) => {
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.counter(param(req, "id"), who, req.body)));
  });

  accept = asyncHandler(async (req: Request, res: Response) => {
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.accept(param(req, "id"), who, req.body.version)));
  });

  decline = asyncHandler(async (req: Request, res: Response) => {
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.decline(param(req, "id"), who, req.body.reason)));
  });

  setStatus = asyncHandler(async (req: Request, res: Response) => {
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.setStatus(param(req, "id"), who, req.body.status, req.body.note)));
  });

  listMessages = asyncHandler(async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "private, no-store");
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.listMessages(param(req, "id"), who)));
  });

  postMessage = asyncHandler(async (req: Request, res: Response) => {
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.postMessage(param(req, "id"), who, req.body)), 201);
  });

  addProof = asyncHandler(async (req: Request, res: Response) => {
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.addProof(param(req, "id"), who, req.body)), 201);
  });

  decideProof = asyncHandler(async (req: Request, res: Response) => {
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.decideProof(param(req, "id"), who, param(req, "proofId"), req.body)));
  });

  requestSample = asyncHandler(async (req: Request, res: Response) => {
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.requestSample(param(req, "id"), who, req.body)), 201);
  });

  sampleAction = asyncHandler(async (req: Request, res: Response) => {
    const { action, ...body } = req.body;
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.sampleAction(param(req, "id"), who, param(req, "sampleId"), action, body)));
  });

  reorder = asyncHandler(async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "private, no-store");
    const who = await workflowActor(req);
    ok(res, view(who, await workflow.reorderLines(param(req, "id"), who)));
  });
}

export const quotationWorkflowController = new QuotationWorkflowController();
