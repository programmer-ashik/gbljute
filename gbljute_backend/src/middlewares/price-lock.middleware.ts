import type { NextFunction, Request, Response } from "express";
import { optionalAuthMiddleware } from "./auth.middleware.js";
import { canSeePrices, stripPrices, TOTAL_KEYS } from "../utils/price-access.js";
import { PRICED_STATUSES } from "../utils/quotation-workflow.js";

/** Routes whose responses can contain catalogue prices. */
const CATALOGUE_PREFIXES = [
  "/api/v1/products",
  "/api/products",
  "/api/v1/catalogue",
  "/api/v1/categories",
  "/api/v1/subcategories",
  "/api/subcategories",
  "/api/v1/wishlist",
  "/api/v1/templates",
  "/api/v1/cms",
];
/** Routes where "total"/"subtotal" are money, not counts. */
const MONEY_TOTAL_PREFIXES = ["/api/v1/cart", "/api/v1/quotations"];

/** Quotation statuses in which the admin has priced and sent the quote to the buyer. */
const QUOTED_STATUSES = PRICED_STATUSES;
const isSentQuotation = (obj: Record<string, unknown>) =>
  typeof obj.quotationNumber === "string" && QUOTED_STATUSES.has(String(obj.status));

const runOptionalAuth = (req: Request, res: Response) =>
  new Promise<void>((resolve) => {
    void optionalAuthMiddleware(req, res, () => resolve());
  });

/**
 * Approved-buyer price lock. For viewers who may not see prices (see canSeePrices), every
 * price field is removed from catalogue, cart and quotation responses before they leave the
 * server, so prices cannot be read from the API or the page source. Quotations the admin
 * has already sent keep their prices: those are the buyer's own quote.
 */
export const priceLockMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  const path = req.originalUrl.split("?")[0];
  const moneyTotals = MONEY_TOTAL_PREFIXES.some((prefix) => path.startsWith(prefix));
  const catalogue = CATALOGUE_PREFIXES.some((prefix) => path.startsWith(prefix));
  if (!moneyTotals && !catalogue) return next();

  try {
    if (!req.user) await runOptionalAuth(req, res);
    if (await canSeePrices(req.user)) return next();
  } catch {
    // Fail closed: if the check itself fails, prices are hidden.
  }

  // A price-range filter would reveal prices one query at a time: ignore it.
  if (req.query && typeof req.query === "object") {
    delete (req.query as Record<string, unknown>).minPrice;
    delete (req.query as Record<string, unknown>).maxPrice;
  }

  const extraKeys = moneyTotals ? TOTAL_KEYS : new Set<string>();
  const originalJson = res.json.bind(res);
  res.json = ((body?: unknown) => {
    const plain = body === undefined ? body : JSON.parse(JSON.stringify(body));
    const stripped = stripPrices(plain, extraKeys, isSentQuotation);
    if (stripped && typeof stripped === "object" && !Array.isArray(stripped)) {
      (stripped as Record<string, unknown>).pricesHidden = true;
    }
    return originalJson(stripped);
  }) as typeof res.json;
  res.setHeader("X-Prices-Hidden", "1");
  // Responses differ per viewer: never let a shared cache serve them across users.
  res.setHeader("Cache-Control", "private, no-store");
  return next();
};
