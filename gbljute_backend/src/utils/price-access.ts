import { AppSettings, type PriceVisibility } from "../models/settings.model.js";
import { User, type BuyerStatus, type UserRole } from "../models/user.model.js";

const STAFF_ROLES: ReadonlySet<UserRole> = new Set(["admin", "super_admin", "vendor"]);
const CACHE_MS = 15_000;

let cached: { value: PriceVisibility; at: number } | null = null;

/** The "Who can see prices" setting, cached briefly because every catalogue request checks it. */
export async function getPriceVisibility(): Promise<PriceVisibility> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  const doc = await AppSettings.findOne({ key: "default" }).select("pricing").lean();
  // Fail closed: when the setting is missing or unreadable, prices stay locked.
  const value: PriceVisibility = doc?.pricing?.visibility === "public" ? "public" : "approved";
  cached = { value, at: Date.now() };
  return value;
}

export function clearPriceVisibilityCache() {
  cached = null;
}

/**
 * A missing status means the account existed before the price lock; those buyers were
 * approved when the lock was introduced.
 */
export const isApprovedBuyer = (status: BuyerStatus | undefined | null) => !status || status === "approved";

/** Whether this viewer may see prices. Staff always can; customers once approved. */
export async function canSeePrices(user?: { id: string; role: UserRole } | null): Promise<boolean> {
  if (user && STAFF_ROLES.has(user.role)) return true;
  if ((await getPriceVisibility()) === "public") return true;
  if (!user) return false;
  const doc = await User.findById(user.id).select("buyerStatus").lean();
  return Boolean(doc) && isApprovedBuyer(doc?.buyerStatus);
}

/** Keys that carry prices or price rules in catalogue, cart and quotation responses. */
export const PRICE_KEYS: ReadonlySet<string> = new Set([
  "price",
  "basePrice",
  "discountPrice",
  "unitPrice",
  "extraPrice",
  "listPrice",
  "salePrice",
  "compareAtPrice",
  "finalPrice",
  "minPrice",
  "maxPrice",
  "priceRange",
  "lineTotal",
  "volumeTiers",
  "boxPricing",
  "discount",
  "fobPrice",
  "brandedSurcharge",
  "systemEstimate",
]);

/** Extra keys that are money totals in cart and quotation responses (not counts). */
export const TOTAL_KEYS: ReadonlySet<string> = new Set(["subtotal", "total", "totalPrice", "grandTotal", "totals", "discountTotal"]);

/**
 * Remove price fields from a JSON value, recursively. `extraKeys` adds keys for routes where
 * "total" means money rather than a count. `keepObject` lets a caller leave an object as it is,
 * e.g. a quotation the admin has already priced and sent.
 */
export function stripPrices(
  value: unknown,
  extraKeys: ReadonlySet<string> = new Set(),
  keepObject?: (obj: Record<string, unknown>) => boolean,
): unknown {
  if (Array.isArray(value)) return value.map((item) => stripPrices(item, extraKeys, keepObject));
  if (!value || typeof value !== "object") return value;
  if (value instanceof Date) return value;
  const obj = value as Record<string, unknown>;
  if (keepObject?.(obj)) return obj;
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(obj)) {
    if (PRICE_KEYS.has(key) || extraKeys.has(key)) continue;
    out[key] = stripPrices(child, extraKeys, keepObject);
  }
  return out;
}
