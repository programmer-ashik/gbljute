import mongoose from "mongoose";
import type { IQuotation, IQuoteVersion, IQuotationSample } from "../models/quotation.model.js";
import { QuotationMessage } from "../models/quotation-message.model.js";
import { Product } from "../models/product.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/api-error.js";
import { isOwnUploadUrl, normalizeCustomSpec, type CustomSpecInput } from "../utils/customization.js";
import { productCartonOptions } from "../utils/carton.js";
import {
  MESSAGE_EMAIL_INTERVAL_MS,
  NEGOTIABLE_STATUSES,
  acceptProblem,
  latestProofs,
  linesAwaitingApproval,
  normalizeStatus,
  quoteHasExpired,
  sampleStep,
  staffCanMove,
  type SampleAction,
} from "../utils/quotation-workflow.js";
import { quotationService } from "./quotation.service.js";
import { quotationNotify } from "./quotation-notify.service.js";
import { settingsService } from "./settings.service.js";

/** The signed-in user and what their role allows (see QuotationController.actor). */
export interface WorkflowActor {
  id: string;
  role?: string;
  email?: string;
  canViewAll?: boolean;
  canEdit?: boolean;
}

type Side = "buyer" | "staff";
type File = { url: string; name?: string };

const oid = (id: string) => new mongoose.Types.ObjectId(id);
const round2 = (value: number) => Math.round(value * 100) / 100;

/** The buyer who owns the quotation (staff rights do not count here). */
function ownsQuotation(doc: IQuotation, actor?: WorkflowActor | null): boolean {
  if (!actor?.id) return false;
  if (doc.createdBy && String(doc.createdBy) === actor.id) return true;
  if (doc.buyerAccountId && String(doc.buyerAccountId) === actor.id) return true;
  return doc.buyerAccountId === undefined && Boolean(actor.email) && actor.email!.toLowerCase() === doc.client.email.toLowerCase();
}

function assertBuyer(doc: IQuotation, actor?: WorkflowActor | null) {
  if (!ownsQuotation(doc, actor)) throw new ApiError(403, "Only the buyer can do this", "NOT_THE_BUYER");
}

function assertStaff(actor?: WorkflowActor | null): asserts actor is WorkflowActor {
  if (!actor?.canEdit) throw new ApiError(403, "Forbidden");
}

/** Buyers act as the buyer on their own quotations; staff act as staff on any other. */
function sideOf(doc: IQuotation, actor: WorkflowActor | null | undefined, write: boolean): Side {
  if (ownsQuotation(doc, actor)) return "buyer";
  if (write ? actor?.canEdit : actor?.canViewAll) return "staff";
  throw new ApiError(403, "Forbidden");
}

function log(doc: IQuotation, by: Side | "system", type: string, userId?: string, detail?: string) {
  doc.activity.push({ at: new Date(), by, type, userId: userId ? oid(userId) : undefined, detail });
}

function checkFiles(files: File[] | undefined, what: string) {
  for (const file of files ?? []) {
    if (!isOwnUploadUrl(file.url)) throw new ApiError(400, `${what} must be uploaded through the website`, "FILE_NOT_ALLOWED");
  }
}

const latestVersion = (doc: IQuotation): IQuoteVersion | undefined =>
  doc.versions.reduce<IQuoteVersion | undefined>((best, item) => (!best || item.number > best.number ? item : best), undefined);

const lineName = (doc: IQuotation, lineId: string) => doc.items.find((item) => item.lineId === lineId)?.name ?? lineId;

function assertLines(doc: IQuotation, lineIds: string[]) {
  const known = new Set(doc.items.map((item) => item.lineId).filter(Boolean));
  const unknown = lineIds.filter((lineId) => !known.has(lineId));
  if (unknown.length) throw new ApiError(400, "Some lines are not on this quotation", "LINE_NOT_FOUND");
  if (new Set(lineIds).size !== lineIds.length) throw new ApiError(400, "Each line can be listed once", "LINE_REPEATED");
}

async function staffName(userId: string) {
  const user = await User.findById(userId).select("name").lean<{ name?: string }>();
  return user?.name?.trim().split(/\s+/)[0] || "GBL Jute";
}

export class QuotationWorkflowService {
  /** Our latest quote expires when its date passes without an answer. */
  async expireIfDue(doc: IQuotation) {
    if ((doc.status === "quoted" || doc.status === "negotiating") && quoteHasExpired(doc.versions)) {
      doc.status = "expired";
      log(doc, "system", "expired");
      await doc.save();
    }
    return doc;
  }

  async load(id: string) {
    return this.expireIfDue(await quotationService.getById(id));
  }

  /* ------------------------------------------------------------ negotiation */

  /**
   * Staff send a priced offer: optional new prices or quantities per line, validity and terms.
   * Every line needs a price. The offer is saved as a new version and emailed as a PDF.
   */
  async sendQuote(
    id: string,
    actor: WorkflowActor | null | undefined,
    body: {
      lines?: Array<{ lineId: string; unitPrice?: number; quantity?: number }>;
      validUntil?: Date | null;
      terms?: { payment?: string; leadTime?: string; other?: string };
      note?: string;
      message?: string;
    },
  ) {
    assertStaff(actor);
    const doc = await this.load(id);
    if (!NEGOTIABLE_STATUSES.has(doc.status) && doc.status !== "expired") {
      throw new ApiError(409, `A quotation that is ${doc.status} cannot get a new offer`, "QUOTE_NOT_NEGOTIABLE");
    }
    if (body.lines?.length) {
      assertLines(doc, body.lines.map((line) => line.lineId));
      await quotationService.repriceLines(
        doc,
        new Map(body.lines.map((line) => [line.lineId, { unitPrice: line.unitPrice, quantity: line.quantity }])),
      );
    }
    const unpriced = doc.items.filter((item) => item.priceSource === "on-request" || !(item.unitPrice > 0));
    if (unpriced.length) {
      throw new ApiError(409, `Set a price on every line first: ${unpriced.map((item) => item.name).join(", ")}`, "LINES_WITHOUT_PRICE");
    }
    const settings = await settingsService.get();
    const validUntil =
      body.validUntil ?? new Date(Date.now() + (settings.quotation?.validDays || 30) * 24 * 60 * 60 * 1000);
    if (validUntil.getTime() <= Date.now()) throw new ApiError(400, "The offer must be valid until a future date", "VALIDITY_IN_PAST");

    for (const version of doc.versions) if (version.status === "open") version.status = "superseded";
    const number = (latestVersion(doc)?.number ?? 0) + 1;
    doc.versions.push({
      number,
      by: "staff",
      status: "open",
      lines: doc.items.map((item) => ({ lineId: item.lineId!, quantity: item.quantity, unitPrice: item.unitPrice, targetPrice: null })),
      subtotal: doc.subtotal,
      total: doc.total,
      currency: doc.currency,
      validUntil,
      terms: body.terms,
      note: body.note,
      createdBy: oid(actor.id),
      createdAt: new Date(),
    });
    doc.validUntil = validUntil;
    doc.status = doc.versions.some((version) => version.by === "buyer") ? "negotiating" : "quoted";
    doc.reviewedBy = oid(actor.id);
    log(doc, "staff", "quoted", actor.id, `v${number}`);
    doc.markModified("versions");
    await doc.save();

    const message = [body.message?.trim(), quotationNotify.offerNote(doc)].filter(Boolean).join("\n\n");
    const emailed = await quotationService.emailQuote(doc, message);
    await doc.save(); // keeps the PDF link set while emailing
    return { quotation: doc, version: number, emailed };
  }

  /** The buyer answers our latest offer with target prices and/or quantities, and a note. */
  async counter(
    id: string,
    actor: WorkflowActor | null | undefined,
    body: { lines: Array<{ lineId: string; quantity?: number; targetPrice?: number | null }>; note?: string },
  ) {
    const doc = await this.load(id);
    assertBuyer(doc, actor);
    const latest = latestVersion(doc);
    if (!(doc.status === "quoted" || doc.status === "negotiating") || !latest || latest.by !== "staff" || latest.status !== "open") {
      throw new ApiError(409, "There is no open offer to answer", "NO_OPEN_QUOTE");
    }
    assertLines(doc, body.lines.map((line) => line.lineId));
    const asked = new Map(body.lines.map((line) => [line.lineId, line]));
    const changes = body.lines.some((line) => {
      const offered = latest.lines.find((item) => item.lineId === line.lineId);
      return (line.targetPrice != null && line.targetPrice !== offered?.unitPrice) || (line.quantity != null && line.quantity !== offered?.quantity);
    });
    if (!changes && !body.note?.trim()) {
      throw new ApiError(400, "Change a price or quantity, or add a note", "COUNTER_EMPTY");
    }
    latest.status = "countered";
    const number = latest.number + 1;
    doc.versions.push({
      number,
      by: "buyer",
      status: "open",
      lines: latest.lines.map((line) => ({
        lineId: line.lineId,
        quantity: asked.get(line.lineId)?.quantity ?? line.quantity,
        unitPrice: null,
        targetPrice: asked.get(line.lineId)?.targetPrice ?? null,
      })),
      currency: doc.currency,
      note: body.note?.trim(),
      createdBy: oid(actor!.id),
      createdAt: new Date(),
    });
    doc.status = "negotiating";
    log(doc, "buyer", "countered", actor!.id, `v${number}`);
    doc.markModified("versions");
    await doc.save();
    await quotationNotify.toTeam(doc, "counter-offer received", [
      `The buyer answered offer v${latest.number} with counter-offer v${number}.`,
      ...(body.note?.trim() ? [`Note: ${body.note.trim()}`] : []),
    ]);
    return { quotation: doc, version: number };
  }

  /** The buyer accepts our latest open offer while it is valid. Prices are then locked. */
  async accept(id: string, actor: WorkflowActor | null | undefined, versionNumber: number) {
    const doc = await this.load(id);
    assertBuyer(doc, actor);
    if (!(doc.status === "quoted" || doc.status === "negotiating")) {
      throw new ApiError(409, "There is no open offer to accept", "NO_OPEN_QUOTE");
    }
    const problem = acceptProblem(doc.versions, versionNumber);
    if (problem) {
      const messages: Record<NonNullable<typeof problem>, string> = {
        NOT_LATEST: "Only our latest offer can be accepted",
        NOT_A_QUOTE: "Only an offer from our team can be accepted",
        NOT_OPEN: "This offer is no longer open",
        EXPIRED: "This offer has expired",
      };
      throw new ApiError(409, messages[problem], `QUOTE_${problem}`);
    }
    const version = doc.versions.find((item) => item.number === versionNumber)!;
    version.status = "accepted";
    doc.acceptedVersion = versionNumber;
    doc.acceptedAt = new Date();
    doc.status = "accepted";
    log(doc, "buyer", "accepted", actor!.id, `v${versionNumber}`);
    doc.markModified("versions");
    await doc.save();
    await Promise.all([
      quotationNotify.toBuyer(doc, { type: "accepted" }),
      quotationNotify.toTeam(doc, "offer accepted", [`Offer v${versionNumber} was accepted. Send the proforma invoice.`]),
    ]);
    return doc;
  }

  /** The buyer declines (before accepting). */
  async decline(id: string, actor: WorkflowActor | null | undefined, reason?: string) {
    const doc = await this.load(id);
    assertBuyer(doc, actor);
    if (!NEGOTIABLE_STATUSES.has(doc.status)) {
      throw new ApiError(409, "This quotation can no longer be declined", "CANNOT_DECLINE");
    }
    for (const version of doc.versions) if (version.status === "open") version.status = "superseded";
    doc.status = "declined";
    log(doc, "buyer", "declined", actor!.id, reason?.trim());
    doc.markModified("versions");
    await doc.save();
    await quotationNotify.toTeam(doc, "declined by the buyer", reason?.trim() ? [`Reason: ${reason.trim()}`] : []);
    return doc;
  }

  /** Staff move the quotation along the pipeline by hand (see STAFF_MOVES). */
  async setStatus(id: string, actor: WorkflowActor | null | undefined, requested: string, note?: string) {
    assertStaff(actor);
    const status = normalizeStatus(requested);
    if (!status) throw new ApiError(400, "Unknown status", "STATUS_UNKNOWN");
    const doc = await this.load(id);
    const from = doc.status;
    if (from === status) return doc;
    if (!staffCanMove(from, status)) {
      throw new ApiError(409, `A quotation cannot go from ${from} to ${status} by hand`, "STATUS_MOVE_NOT_ALLOWED");
    }
    if (status === "order") {
      const waiting = linesAwaitingApproval(doc.items, doc.proofs);
      if (waiting.length) {
        throw new ApiError(
          409,
          `Designs still need the buyer's approval: ${waiting.map((lineId) => lineName(doc, lineId)).join(", ")}`,
          "PROOFS_PENDING",
        );
      }
    }
    if (status === "accepted" && (from === "quoted" || from === "negotiating")) {
      // Recorded for an acceptance agreed outside the website: our latest offer must be open.
      const latest = latestVersion(doc);
      if (!latest || latest.by !== "staff" || latest.status !== "open") {
        throw new ApiError(409, "Send an offer first, then record its acceptance", "NO_OPEN_QUOTE");
      }
      latest.status = "accepted";
      doc.acceptedVersion = latest.number;
      doc.acceptedAt = new Date();
      doc.markModified("versions");
    }
    if (status === "negotiating" && from === "accepted") {
      doc.acceptedVersion = null;
      doc.acceptedAt = null;
    }
    doc.status = status;
    log(doc, "staff", `status:${status}`, actor.id, note?.trim());
    await doc.save();
    if (status !== "sample") await quotationNotify.toBuyer(doc, { type: "status", status });
    return doc;
  }

  /* --------------------------------------------------------------- messages */

  async listMessages(id: string, actor: WorkflowActor | null | undefined) {
    const doc = await quotationService.getById(id);
    const side = sideOf(doc, actor, false);
    const messages = await QuotationMessage.find({ quotation: doc._id }).sort({ createdAt: 1 }).lean();
    const unread = side === "buyer" ? "unreadForBuyer" : "unreadForStaff";
    if (doc[unread] > 0) {
      doc[unread] = 0;
      await doc.save();
    }
    return messages;
  }

  async postMessage(id: string, actor: WorkflowActor | null | undefined, body: { body?: string; attachments?: File[] }) {
    const doc = await quotationService.getById(id);
    const side = sideOf(doc, actor, true);
    if (doc.status === "draft") throw new ApiError(409, "Send the quotation request first", "QUOTE_DRAFT");
    const text = body.body?.trim() ?? "";
    const attachments = body.attachments ?? [];
    if (!text && !attachments.length) throw new ApiError(400, "Write a message or attach a file", "MESSAGE_EMPTY");
    checkFiles(attachments, "Attachments");
    const authorName = side === "buyer" ? doc.client.name : await staffName(actor!.id);
    const message = await QuotationMessage.create({
      quotation: doc._id,
      author: side,
      authorId: oid(actor!.id),
      authorName,
      body: text,
      attachments,
    });
    const other: Side = side === "buyer" ? "staff" : "buyer";
    if (other === "buyer") doc.unreadForBuyer += 1;
    else doc.unreadForStaff += 1;
    doc.lastMessageAt = message.createdAt;
    // One email per thread and side every 15 minutes, so a conversation is not an email storm.
    const lastEmail = doc.lastMessageEmail?.[other];
    const emailNow = !lastEmail || Date.now() - new Date(lastEmail).getTime() >= MESSAGE_EMAIL_INTERVAL_MS;
    if (emailNow) doc.lastMessageEmail = { ...(doc.lastMessageEmail ?? {}), [other]: new Date() };
    await doc.save();
    if (emailNow) {
      if (other === "buyer") await quotationNotify.toBuyer(doc, { type: "message", author: authorName });
      else await quotationNotify.toTeam(doc, "new message from the buyer", [text.slice(0, 500)]);
    }
    return message;
  }

  /* ----------------------------------------------------------------- proofs */

  async addProof(id: string, actor: WorkflowActor | null | undefined, body: { lineId: string; file: File; note?: string }) {
    assertStaff(actor);
    const doc = await this.load(id);
    if (["draft", "declined", "expired", "order"].includes(doc.status)) {
      throw new ApiError(409, `Proofs cannot be added to a quotation that is ${doc.status}`, "PROOF_NOT_ALLOWED");
    }
    assertLines(doc, [body.lineId]);
    checkFiles([body.file], "Proofs");
    const version = (latestProofs(doc.proofs).get(body.lineId)?.version ?? 0) + 1;
    doc.proofs.push({
      lineId: body.lineId,
      version,
      file: body.file,
      note: body.note?.trim(),
      status: "pending",
      uploadedBy: oid(actor.id),
      uploadedAt: new Date(),
    });
    log(doc, "staff", "proof", actor.id, `${lineName(doc, body.lineId)} v${version}`);
    await doc.save();
    await quotationNotify.toBuyer(doc, { type: "proof", line: lineName(doc, body.lineId) });
    return doc;
  }

  async decideProof(
    id: string,
    actor: WorkflowActor | null | undefined,
    proofId: string,
    body: { decision: "approve" | "changes"; note?: string },
  ) {
    const doc = await this.load(id);
    assertBuyer(doc, actor);
    const proof = doc.proofs.find((item) => String(item._id) === proofId);
    if (!proof) throw new ApiError(404, "Proof not found", "PROOF_NOT_FOUND");
    if (latestProofs(doc.proofs).get(proof.lineId) !== proof) {
      throw new ApiError(409, "A newer proof exists for this line", "PROOF_SUPERSEDED");
    }
    if (proof.status !== "pending") throw new ApiError(409, "This proof was already answered", "PROOF_DECIDED");
    if (body.decision === "changes" && !body.note?.trim()) {
      throw new ApiError(400, "Tell us what to change", "PROOF_NOTE_REQUIRED");
    }
    proof.status = body.decision === "approve" ? "approved" : "changes-requested";
    proof.decidedAt = new Date();
    proof.decisionNote = body.note?.trim();
    log(doc, "buyer", body.decision === "approve" ? "proof-approved" : "proof-changes", actor!.id, `${lineName(doc, proof.lineId)} v${proof.version}`);
    doc.markModified("proofs");
    await doc.save();
    await quotationNotify.toTeam(doc, body.decision === "approve" ? "design approved" : "design changes requested", [
      `${lineName(doc, proof.lineId)}, proof v${proof.version}`,
      ...(proof.decisionNote ? [`Buyer: ${proof.decisionNote}`] : []),
    ]);
    return doc;
  }

  /* ---------------------------------------------------------------- samples */

  async requestSample(
    id: string,
    actor: WorkflowActor | null | undefined,
    body: { lines: Array<{ lineId: string; quantity: number }>; note?: string },
  ) {
    const doc = await this.load(id);
    assertBuyer(doc, actor);
    if (!["quoted", "negotiating", "accepted", "sample"].includes(doc.status)) {
      throw new ApiError(409, "Samples can be requested once we have sent an offer", "SAMPLE_NOT_ALLOWED");
    }
    if (doc.samples.some((sample) => ["requested", "quoted", "confirmed"].includes(sample.status))) {
      throw new ApiError(409, "You already have a sample request in progress", "SAMPLE_OPEN");
    }
    assertLines(doc, body.lines.map((line) => line.lineId));
    for (const line of body.lines) {
      const item = doc.items.find((entry) => entry.lineId === line.lineId)!;
      if (line.quantity > item.quantity) throw new ApiError(400, `More samples than ordered for ${item.name}`, "SAMPLE_QUANTITY");
    }
    doc.samples.push({ lines: body.lines, note: body.note?.trim(), status: "requested", requestedAt: new Date() });
    if (doc.status === "accepted") doc.status = "sample";
    log(doc, "buyer", "sample-requested", actor!.id);
    await doc.save();
    await quotationNotify.toTeam(doc, "sample request", [
      body.lines.map((line) => `${line.quantity} × ${lineName(doc, line.lineId)}`).join(", "),
      ...(body.note?.trim() ? [`Note: ${body.note.trim()}`] : []),
    ]);
    return doc;
  }

  async sampleAction(
    id: string,
    actor: WorkflowActor | null | undefined,
    sampleId: string,
    action: SampleAction,
    body: {
      charge?: number | null;
      courierCost?: number | null;
      free?: boolean;
      carrier?: string;
      trackingNumber?: string;
      feedback?: string;
      approved?: boolean;
      reason?: string;
    },
  ) {
    const doc = await this.load(id);
    const side = sideOf(doc, actor, true);
    const sample = doc.samples.find((item) => String(item._id) === sampleId) as IQuotationSample | undefined;
    if (!sample) throw new ApiError(404, "Sample request not found", "SAMPLE_NOT_FOUND");
    const next = sampleStep(action, sample.status, side);
    if (!next) throw new ApiError(409, `This step is not possible now (${sample.status})`, "SAMPLE_STEP_NOT_ALLOWED");

    if (action === "quote") {
      if (body.free) {
        sample.free = true;
        sample.charge = null;
        sample.courierCost = null;
      } else {
        if (body.charge == null) throw new ApiError(400, "Enter the sample charge, or mark the samples free", "SAMPLE_CHARGE_REQUIRED");
        sample.free = false;
        sample.charge = round2(body.charge);
        sample.courierCost = body.courierCost == null ? null : round2(body.courierCost);
      }
    }
    if (action === "send") {
      sample.carrier = body.carrier?.trim();
      sample.trackingNumber = body.trackingNumber?.trim();
    }
    if (action === "feedback") {
      sample.feedback = body.feedback?.trim();
      sample.approved = body.approved ?? null;
    }
    if (action === "cancel" && body.reason?.trim()) sample.feedback = body.reason.trim();
    sample.status = next;
    sample.updatedAt = new Date();
    log(doc, side, `sample-${action}`, actor!.id);
    doc.markModified("samples");
    await doc.save();

    if (action === "quote") {
      await quotationNotify.toBuyer(doc, { type: "sample-quoted", charge: sample.charge, courier: sample.courierCost, free: sample.free });
    } else if (action === "send") {
      await quotationNotify.toBuyer(doc, { type: "sample-sent", carrier: sample.carrier, tracking: sample.trackingNumber });
    } else if (side === "buyer") {
      const what = { confirm: "sample request confirmed", feedback: "sample feedback", cancel: "sample request cancelled" } as const;
      await quotationNotify.toTeam(doc, what[action as keyof typeof what] ?? "sample update", [
        ...(sample.feedback ? [`Buyer: ${sample.feedback}`] : []),
        ...(action === "feedback" && sample.approved != null ? [sample.approved ? "Samples approved." : "Samples not approved."] : []),
      ]);
    }
    return doc;
  }

  /* ---------------------------------------------------------------- re-order */

  /**
   * Lines to start a new quotation from an earlier one, checked against today's catalogue.
   * Prices are not copied: the new request is priced again.
   */
  async reorderLines(id: string, actor: WorkflowActor | null | undefined) {
    const doc = await quotationService.getById(id);
    sideOf(doc, actor, false);
    if (doc.status === "draft") throw new ApiError(409, "Send the quotation request first", "QUOTE_DRAFT");
    const printOptions = (await settingsService.get()).printOptions ?? [];
    const lines = [];
    for (const item of doc.items) {
      const productId = String((item.product as unknown as { _id?: unknown })?._id ?? item.product);
      const product = await Product.findById(productId).lean();
      const issues: string[] = [];
      if (!product || product.isActive === false) {
        issues.push("PRODUCT_UNAVAILABLE");
      } else {
        if (item.variant?.sku && product.variants?.length && !product.variants.some((variant) => variant.sku === item.variant!.sku)) {
          issues.push("VARIANT_UNAVAILABLE");
        }
        if (item.carton?.key && !productCartonOptions(product).some((carton) => carton.key === item.carton!.key)) {
          issues.push("CARTON_UNAVAILABLE");
        }
        if (item.customSpec) {
          try {
            normalizeCustomSpec(product, printOptions, item.customSpec as CustomSpecInput);
          } catch {
            issues.push("CUSTOMIZATION_CHANGED");
          }
        }
      }
      lines.push({
        product: productId,
        name: item.name,
        quantity: item.quantity,
        unitType: item.unitType,
        variant: item.variant,
        customSpec: item.customSpec,
        cartonKey: issues.includes("CARTON_UNAVAILABLE") ? undefined : item.carton?.key,
        available: !issues.includes("PRODUCT_UNAVAILABLE"),
        issues,
      });
    }
    return { quotationNumber: doc.quotationNumber, lines };
  }
}

export const quotationWorkflowService = new QuotationWorkflowService();
