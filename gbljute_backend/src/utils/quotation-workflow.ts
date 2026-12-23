/**
 * Quotation pipeline rules (CLAUDE.md, Phase 6):
 * New → In review → Quoted → Negotiating → Accepted → Sample → Order, plus Declined and Expired.
 * Pure functions only, so they can be tested without a database.
 */

export const QUOTATION_STATUSES = [
  "draft",
  "new",
  "in-review",
  "quoted",
  "negotiating",
  "accepted",
  "sample",
  "order",
  "declined",
  "expired",
] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

/** Status names used before Phase 6, still accepted from older clients and stored documents. */
export const LEGACY_STATUS: Record<string, QuotationStatus> = {
  pending: "new",
  reviewed: "in-review",
  sent: "quoted",
  approved: "accepted",
  rejected: "declined",
};

export const LEGACY_STATUSES = Object.keys(LEGACY_STATUS);

export function normalizeStatus(value: string): QuotationStatus | null {
  if ((QUOTATION_STATUSES as readonly string[]).includes(value)) return value as QuotationStatus;
  return LEGACY_STATUS[value] ?? null;
}

/** Statuses in which the buyer has our prices (price lock lets them through). */
export const PRICED_STATUSES: ReadonlySet<string> = new Set(["quoted", "negotiating", "accepted", "sample", "order", "sent", "approved"]);

/** Prices are fixed once the buyer accepted; staff reopen the negotiation to change them. */
export const LOCKED_STATUSES: ReadonlySet<QuotationStatus> = new Set(["accepted", "sample", "order"]);

/** Statuses a negotiation round can happen in. */
export const NEGOTIABLE_STATUSES: ReadonlySet<QuotationStatus> = new Set(["new", "in-review", "quoted", "negotiating"]);

/**
 * Moves staff may make by hand. Quoted, Negotiating and Accepted normally follow from actions
 * (a quote, a counter-offer, the buyer's acceptance); staff can still record an acceptance
 * agreed by email, and reopen an accepted quotation for a new round.
 */
const STAFF_MOVES: Record<QuotationStatus, readonly QuotationStatus[]> = {
  draft: ["new", "declined"],
  new: ["in-review", "declined"],
  "in-review": ["new", "declined"],
  quoted: ["accepted", "declined", "expired"],
  negotiating: ["accepted", "declined", "expired"],
  accepted: ["negotiating", "sample", "order", "declined"],
  sample: ["accepted", "order", "declined"],
  order: [],
  declined: ["in-review"],
  expired: ["in-review"],
};

export function staffCanMove(from: QuotationStatus, to: QuotationStatus): boolean {
  return from === to || STAFF_MOVES[from].includes(to);
}

export function allowedStaffMoves(from: QuotationStatus): readonly QuotationStatus[] {
  return STAFF_MOVES[from];
}

/* ------------------------------------------------------------ design approval */

export interface LineForGate {
  lineId?: string;
  customizedModules?: string[];
  variant?: { customization?: string };
}

export interface ProofForGate {
  lineId: string;
  version: number;
  status: "pending" | "approved" | "changes-requested";
}

/** Lines that need a design approved before production: customized or branded lines. */
export function linesNeedingProof(items: LineForGate[]): string[] {
  return items
    // A target price alone changes nothing to produce, so it needs no proof.
    .filter(
      (item) =>
        item.lineId &&
        ((item.customizedModules ?? []).some((key) => key !== "proposal") || item.variant?.customization === "branded"),
    )
    .map((item) => item.lineId!);
}

/** The newest proof of each line. */
export function latestProofs<T extends ProofForGate>(proofs: T[]): Map<string, T> {
  const latest = new Map<string, T>();
  for (const proof of proofs) {
    const current = latest.get(proof.lineId);
    if (!current || proof.version > current.version) latest.set(proof.lineId, proof);
  }
  return latest;
}

/** Customized lines whose newest proof is not approved (or that have no proof yet). */
export function linesAwaitingApproval(items: LineForGate[], proofs: ProofForGate[]): string[] {
  const latest = latestProofs(proofs);
  return linesNeedingProof(items).filter((lineId) => latest.get(lineId)?.status !== "approved");
}

/* ----------------------------------------------------------------- versions */

export interface VersionForAccept {
  number: number;
  by: "staff" | "buyer";
  status: "open" | "countered" | "superseded" | "accepted";
  validUntil?: Date | null;
}

export type AcceptProblem = "NOT_LATEST" | "NOT_A_QUOTE" | "NOT_OPEN" | "EXPIRED" | null;

/** The buyer may accept only our latest quote, while it is open and still valid. */
export function acceptProblem(versions: VersionForAccept[], number: number, now = new Date()): AcceptProblem {
  const latest = versions.reduce<VersionForAccept | undefined>((best, item) => (!best || item.number > best.number ? item : best), undefined);
  const wanted = versions.find((item) => item.number === number);
  if (!wanted || !latest || latest.number !== wanted.number) return "NOT_LATEST";
  if (wanted.by !== "staff") return "NOT_A_QUOTE";
  if (wanted.status !== "open") return "NOT_OPEN";
  if (wanted.validUntil && new Date(wanted.validUntil).getTime() < now.getTime()) return "EXPIRED";
  return null;
}

/** True when the latest version is our open quote and its validity has passed. */
export function quoteHasExpired(versions: VersionForAccept[], now = new Date()): boolean {
  const latest = versions.reduce<VersionForAccept | undefined>((best, item) => (!best || item.number > best.number ? item : best), undefined);
  return Boolean(
    latest && latest.by === "staff" && latest.status === "open" && latest.validUntil && new Date(latest.validUntil).getTime() < now.getTime(),
  );
}

/* ------------------------------------------------------------------ samples */

export const SAMPLE_STATUSES = ["requested", "quoted", "confirmed", "sent", "received", "cancelled"] as const;
export type SampleStatus = (typeof SAMPLE_STATUSES)[number];

export type SampleAction = "quote" | "confirm" | "send" | "feedback" | "cancel";

/** Which side may take each step, and from which sample status. */
const SAMPLE_STEPS: Record<SampleAction, { by: "staff" | "buyer" | "either"; from: readonly SampleStatus[]; to: SampleStatus }> = {
  quote: { by: "staff", from: ["requested", "quoted"], to: "quoted" },
  confirm: { by: "buyer", from: ["quoted"], to: "confirmed" },
  send: { by: "staff", from: ["confirmed"], to: "sent" },
  feedback: { by: "buyer", from: ["sent"], to: "received" },
  cancel: { by: "either", from: ["requested", "quoted", "confirmed"], to: "cancelled" },
};

export function sampleStep(action: SampleAction, from: SampleStatus, side: "staff" | "buyer"): SampleStatus | null {
  const step = SAMPLE_STEPS[action];
  if (step.by !== "either" && step.by !== side) return null;
  return step.from.includes(from) ? step.to : null;
}

/** Messages email the other side at most once in this window per thread. */
export const MESSAGE_EMAIL_INTERVAL_MS = 15 * 60 * 1000;
