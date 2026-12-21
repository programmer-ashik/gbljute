import type { IOrder, IOrderActivity, OrderStatus } from "../models/order.model.js";

/** One step a buyer sees on their order page. Never carries staff names or notes. */
export interface OrderTimelineEntry {
  type: "created" | "status" | "tracking" | "refunded";
  status?: OrderStatus;
  at: Date;
}

const STATUSES: OrderStatus[] = ["pending", "paid", "processing", "shipped", "delivered", "cancelled"];

/** "Status changed from paid to shipped" -> "shipped". */
const statusFromMessage = (message: string): OrderStatus | undefined => {
  const match = /\bto (\w+)\s*$/.exec(message);
  return match && (STATUSES as string[]).includes(match[1]) ? (match[1] as OrderStatus) : undefined;
};

/** Buyer-safe history built from the staff activity log: dates and statuses only. */
export function orderTimeline(order: Pick<IOrder, "createdAt" | "activityLog">): OrderTimelineEntry[] {
  const entries: OrderTimelineEntry[] = [];
  const log: IOrderActivity[] = order.activityLog ?? [];
  if (!log.some((item) => item.type === "created") && order.createdAt) {
    entries.push({ type: "created", at: order.createdAt });
  }
  for (const item of log) {
    if (item.type === "created") entries.push({ type: "created", at: item.createdAt });
    else if (item.type === "status") {
      const status = statusFromMessage(item.message);
      if (status) entries.push({ type: "status", status, at: item.createdAt });
    } else if (item.type === "tracking") entries.push({ type: "tracking", at: item.createdAt });
    else if (item.type === "refund") entries.push({ type: "refunded", at: item.createdAt });
  }
  return entries.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

/** The order as its buyer may see it: no internal notes, no staff activity log, plus a timeline. */
export function customerOrderView<T extends Pick<IOrder, "createdAt" | "activityLog">>(order: T) {
  const { internalNotes: _notes, activityLog: _log, stockRestored: _restored, ...rest } = order as T & {
    internalNotes?: unknown;
    stockRestored?: unknown;
  };
  return { ...rest, timeline: orderTimeline(order) };
}
