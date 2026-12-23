/**
 * What a buyer may see of a quotation. Staff internal notes, staff ids and email bookkeeping
 * stay on the server; everything the buyer needs to follow the negotiation is kept.
 */

type Plain = Record<string, unknown>;

const plain = (value: unknown): Plain | null => {
  if (!value || typeof value !== "object") return null;
  const maybe = value as { toObject?: () => Plain };
  return typeof maybe.toObject === "function" ? maybe.toObject() : { ...(value as Plain) };
};

const without = (entry: unknown, keys: string[]) => {
  const copy = plain(entry);
  if (!copy) return entry;
  for (const key of keys) delete copy[key];
  return copy;
};

const STAFF_ONLY = ["createdBy", "reviewedBy", "buyerAccountId", "lastMessageEmail", "unreadForStaff"];

/** One quotation as the buyer sees it. */
export function buyerQuotation<T>(doc: T): T {
  const q = plain(doc);
  if (!q || typeof q.quotationNumber !== "string") return doc;
  for (const key of STAFF_ONLY) delete q[key];
  if (Array.isArray(q.versions)) q.versions = q.versions.map((version) => without(version, ["createdBy"]));
  if (Array.isArray(q.proofs)) q.proofs = q.proofs.map((proof) => without(proof, ["uploadedBy"]));
  if (Array.isArray(q.activity)) {
    q.activity = q.activity.map((entry) => {
      const copy = without(entry, ["userId"]) as Plain;
      // Status notes from staff are internal ("saved in the activity log; the buyer does not see it").
      if (copy.by === "staff") delete copy.detail;
      return copy;
    });
  }
  return q as T;
}

/** A thread message as the buyer sees it: no staff account id. */
export const buyerMessage = <T>(message: T): T => without(message, ["authorId"]) as T;

/**
 * Applies the buyer view to whatever a quotation endpoint returns: one quotation, a page of
 * them, `{ quotation, ... }`, or a list of messages.
 */
export function forBuyer<T>(data: T): T {
  if (Array.isArray(data)) {
    return data.map((item) => (item && typeof item === "object" && "quotationNumber" in item ? buyerQuotation(item) : buyerMessage(item))) as T;
  }
  const value = plain(data);
  if (!value) return data;
  if (typeof value.quotationNumber === "string") return buyerQuotation(data);
  if ("quotation" in value) return { ...value, quotation: buyerQuotation(value.quotation) } as T;
  if (Array.isArray(value.data)) return { ...value, data: forBuyer(value.data) } as T;
  if ("body" in value && "author" in value) return buyerMessage(data);
  return data;
}
