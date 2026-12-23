import mongoose, { FilterQuery } from "mongoose";
import { UserRepository } from "../repositories/user.repository.js";
import { ProductRepository } from "../repositories/product.repository.js";
import { OrderRepository } from "../repositories/order.repository.js";
import { CartRepository } from "../repositories/cart.repository.js";
import { ReviewRepository } from "../repositories/review.repository.js";
import { WishlistRepository } from "../repositories/wishlist.repository.js";
import { StockHistoryRepository } from "../repositories/stock-history.repository.js";
import { emailService } from "./email.service.js";
import { ApiError } from "../utils/api-error.js";
import {
  IOrder,
  IOrderActivity,
  IShippingAddress,
  OrderStatus,
  PaymentStatus,
} from "../models/order.model.js";
import { ICart } from "../models/cart.model.js";
import { IWishlist } from "../models/wishlist.model.js";
import { IReview } from "../models/review.model.js";
import { PreferredLanguage, UserRole } from "../models/user.model.js";
import { getOrderStatusLabel } from "../utils/language.util.js";
import { incrementSalesIfNewlyPaidOrCompleted } from "../utils/order-sales.js";
import { syncProductRating } from "./review.service.js";

const UNFULFILLED_STATUSES: OrderStatus[] = ["pending", "paid", "processing"];
const HIGH_VALUE_TOTAL = 150;
const SLA_HOURS = 48;

const CARRIER_TRACKING_URLS: Record<string, (tracking: string) => string> = {
  DHL: (tracking) =>
    `https://www.dhl.com/en/express/tracking.html?AWB=${encodeURIComponent(tracking)}`,
  FedEx: (tracking) =>
    `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(tracking)}`,
  UPS: (tracking) =>
    `https://www.ups.com/track?tracknum=${encodeURIComponent(tracking)}`,
  GLS: (tracking) =>
    `https://gls-group.com/track/${encodeURIComponent(tracking)}`,
  Correos: (tracking) =>
    `https://www.correos.es/es/en/tools/track-and-trace?number=${encodeURIComponent(tracking)}`,
};

export interface AdminOrderListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: "card" | "paypal" | "cod";
  country?: string;
  carrier?: string;
  from?: string;
  to?: string;
  preset?: "today_unfulfilled" | "high_value" | "pending_refunds" | "overdue";
}

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const orderOwnerId = (order: IOrder) => {
  const user = order.user as unknown as { _id?: unknown } | string;
  if (user && typeof user === "object" && user._id) {
    return String(user._id);
  }
  return String(user);
};

const customerContact = (order: IOrder) => {
  const user = order.user as unknown as {
    email?: string;
    name?: string;
    preferredLanguage?: PreferredLanguage;
  };
  if (user && typeof user === "object") {
    return user;
  }
  return {};
};

const CART_POPULATE = [
  { path: "user", select: "name email phone marketingEmailsEnabled preferredLanguage" },
  { path: "items.product", select: "name images sku" },
];

const WISHLIST_POPULATE = [
  { path: "user", select: "name email phone" },
  { path: "products", select: "name images sku" },
];

const REVIEW_POPULATE = [
  { path: "user", select: "name email" },
  { path: "product", select: "name images sku" },
];

export class AdminService {
  constructor(
    private userRepo: UserRepository,
    private productRepo: ProductRepository,
    private orderRepo: OrderRepository,
    private cartRepo: CartRepository,
    private reviewRepo: ReviewRepository,
    private wishlistRepo: WishlistRepository,
    private stockHistoryRepo?: StockHistoryRepository,
  ) {}

  async getDashboardStats() {
    const [
      users,
      products,
      orders,
      pendingOrders,
      abandonedCarts,
      reviews,
    ] = await Promise.all([
      this.userRepo.count(),
      this.productRepo.count({ isActive: true }),
      this.orderRepo.count(),
      this.orderRepo.count({ status: "pending" }),
      this.cartRepo.count({
        isAbandoned: true,
        "items.0": { $exists: true },
      }),
      this.reviewRepo.count(),
    ]);

    const recentOrders = await this.orderRepo.findAll(
      {},
      { limit: 10, sort: { createdAt: -1 } },
    );

    const revenueOrders = await this.orderRepo.findAll({
      paymentStatus: "paid",
    });
    const revenue = revenueOrders.reduce((sum, order) => sum + order.total, 0);

    return {
      users,
      products,
      orders,
      pendingOrders,
      abandonedCarts,
      reviews,
      revenue,
      recentOrders,
    };
  }

  async updateUserRole(userId: string, role: UserRole) {
    const user = await this.userRepo.update(userId, { role });
    if (!user) {
      throw new ApiError(404, "User not found");
    }
    return user;
  }

  async updateOrderPaymentStatus(
    orderId: string,
    paymentStatus: PaymentStatus,
    actorId?: string,
  ) {
    const existing = await this.requireOrder(orderId);
    const actor = await this.actorName(actorId);
    const order = await this.orderRepo.update(orderId, {
      paymentStatus,
      $push: {
        activityLog: this.activity(
          "payment",
          `Payment status changed from ${existing.paymentStatus} to ${paymentStatus}`,
          actor,
        ),
      },
    });
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    await incrementSalesIfNewlyPaidOrCompleted(this.productRepo, existing, order);
    return order;
  }

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    language: PreferredLanguage = "en",
    actorId?: string,
  ) {
    const existing = await this.requireOrder(orderId);
    if (existing.status === "cancelled" && status !== "cancelled") {
      // Its stock may already be back on the shelf; a new order is the safe way to revive it.
      throw new ApiError(400, "A cancelled order cannot be reopened. Create a new order instead.");
    }
    const actor = await this.actorName(actorId);
    const restock = status === "cancelled" && existing.status !== "cancelled" && !existing.stockRestored;
    if (restock) {
      await this.moveStock(existing.items.map((item) => ({ item, delta: item.quantity })), `Order ${existing.orderNumber} cancelled`, actorId);
    }
    const order = await this.orderRepo.update(orderId, {
      status,
      ...(restock ? { stockRestored: true } : {}),
      $push: {
        activityLog: {
          $each: [
            this.activity("status", `Status changed from ${existing.status} to ${status}`, actor),
            ...(restock ? [this.activity("stock", "Items returned to stock", actor)] : []),
          ],
        },
      },
    });
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    await incrementSalesIfNewlyPaidOrCompleted(this.productRepo, existing, order);
    return {
      ...order,
      statusLabel: getOrderStatusLabel(order.status, language),
    };
  }

  async getOrderStats() {
    const overdueCutoff = new Date(Date.now() - SLA_HOURS * 60 * 60 * 1000);
    const [
      total,
      pendingFulfillment,
      awaitingPayment,
      returnsRequested,
      overdue,
    ] = await Promise.all([
      this.orderRepo.count(),
      this.orderRepo.count({ status: { $in: UNFULFILLED_STATUSES } }),
      this.orderRepo.count({ paymentStatus: "pending" }),
      this.orderRepo.count({ paymentStatus: "refunded" }),
      this.orderRepo.count({
        status: { $in: UNFULFILLED_STATUSES },
        createdAt: { $lt: overdueCutoff },
      }),
    ]);

    return {
      total,
      pendingFulfillment,
      awaitingPayment,
      returnsRequested,
      overdue,
    };
  }

  async getOrders(query: AdminOrderListQuery, language: PreferredLanguage = "en") {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const filter = await this.buildOrderFilter(query);
    const [data, total] = await Promise.all([
      this.orderRepo.findAll(filter, { skip, limit, sort: { createdAt: -1 } }),
      this.orderRepo.count(filter),
    ]);
    return {
      data: data.map((order) => ({
        ...order,
        statusLabel: getOrderStatusLabel(order.status, language),
      })),
      total,
      page,
      limit,
    };
  }

  async getOrderById(orderId: string, language: PreferredLanguage = "en") {
    const order = await this.requireOrder(orderId);
    return {
      ...order,
      statusLabel: getOrderStatusLabel(order.status, language),
    };
  }

  async updateOrderTracking(
    orderId: string,
    body: { carrier?: string; trackingNumber?: string; trackingUrl?: string },
    actorId?: string,
  ) {
    const existing = await this.requireOrder(orderId);
    const actor = await this.actorName(actorId);
    const carrier = body.carrier?.trim() || existing.carrier;
    const trackingNumber = body.trackingNumber?.trim() || existing.trackingNumber;
    let trackingUrl = body.trackingUrl?.trim() || existing.trackingUrl;
    if ((!body.trackingUrl || body.trackingUrl === "") && carrier && trackingNumber) {
      const builder = CARRIER_TRACKING_URLS[carrier];
      trackingUrl = builder ? builder(trackingNumber) : trackingUrl;
    }
    const order = await this.orderRepo.update(orderId, {
      carrier,
      trackingNumber,
      trackingUrl: trackingUrl || undefined,
      $push: {
        activityLog: this.activity(
          "tracking",
          `Tracking updated${carrier || trackingNumber ? `: ${[carrier, trackingNumber].filter(Boolean).join(" ")}` : ""}`,
          actor,
        ),
      },
    });
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    return order;
  }

  async updateOrderAddress(
    orderId: string,
    type: "shipping" | "billing",
    address: IShippingAddress,
    actorId?: string,
  ) {
    const existing = await this.requireOrder(orderId);
    if (existing.status === "shipped" || existing.status === "delivered") {
      throw new ApiError(400, "Address cannot be edited after shipment");
    }
    const actor = await this.actorName(actorId);
    const patch =
      type === "billing"
        ? { billingAddress: address }
        : { shippingAddress: address };
    const order = await this.orderRepo.update(orderId, {
      ...patch,
      $push: {
        activityLog: this.activity(
          "address",
          `${type === "billing" ? "Billing" : "Shipping"} address updated`,
          actor,
        ),
      },
    });
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    return order;
  }

  async updateOrderFulfillment(
    orderId: string,
    partiallyFulfilled: boolean,
    actorId?: string,
  ) {
    await this.requireOrder(orderId);
    const actor = await this.actorName(actorId);
    const order = await this.orderRepo.update(orderId, {
      partiallyFulfilled,
      $push: {
        activityLog: this.activity(
          "fulfillment",
          partiallyFulfilled
            ? "Marked as partially fulfilled"
            : "Cleared partial fulfillment",
          actor,
        ),
      },
    });
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    return order;
  }

  async addOrderNote(orderId: string, text: string, actorId?: string) {
    await this.requireOrder(orderId);
    const actor = await this.actorName(actorId);
    const order = await this.orderRepo.update(orderId, {
      $push: {
        internalNotes: { text, author: actor, createdAt: new Date() },
        activityLog: this.activity("note", "Internal note added", actor),
      },
    });
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    return order;
  }

  async notifyCustomer(
    orderId: string,
    body: { type: "confirmation" | "shipping" | "custom"; subject?: string; message?: string },
    actorId?: string,
    language: PreferredLanguage = "en",
  ) {
    const order = await this.requireOrder(orderId);
    const contact = customerContact(order);
    let email = contact.email;
    if (!email) {
      const user = await this.userRepo.findById(orderOwnerId(order));
      email = user?.email;
    }
    if (!email) {
      throw new ApiError(400, "Customer email is not available");
    }
    const lang = contact.preferredLanguage ?? language;
    let sent = false;
    if (body.type === "confirmation") {
      sent = await emailService.sendOrderConfirmation(email, order, lang);
    } else if (body.type === "shipping") {
      sent = await emailService.sendShippingUpdate(email, order, lang);
    } else {
      if (!body.subject || !body.message) {
        throw new ApiError(400, "Custom notifications require a subject and message");
      }
      sent = await emailService.sendCustomOrderEmail(email, body.subject, body.message);
    }
    const actor = await this.actorName(actorId);
    const updated = await this.orderRepo.update(orderId, {
      $push: {
        activityLog: this.activity(
          "email",
          sent
            ? `${body.type} notification sent to ${email}`
            : `${body.type} notification failed for ${email}`,
          actor,
        ),
      },
    });
    if (!updated) {
      throw new ApiError(404, "Order not found");
    }
    return { order: updated, sent };
  }

  async adjustOrder(
    orderId: string,
    body: {
      items?: Array<{ sku: string; quantity: number }>;
      shippingCost?: number;
      discount?: number;
      tax?: number;
    },
    actorId?: string,
  ) {
    const existing = await this.requireOrder(orderId);
    if (existing.status === "shipped" || existing.status === "delivered" || existing.status === "cancelled") {
      throw new ApiError(400, "Fulfilled or cancelled orders cannot be edited");
    }
    const actor = await this.actorName(actorId);
    let items = existing.items;
    if (body.items) {
      items = existing.items
        .map((item) => {
          const next = body.items?.find((entry) => entry.sku === item.variant.sku);
          if (!next) return item;
          return { ...item, quantity: next.quantity };
        })
        .filter((item) => item.quantity > 0);
      if (items.length === 0) {
        throw new ApiError(400, "Order must keep at least one item");
      }
    }
    // Stock follows the edit: more pieces leave the shelf, fewer (or removed lines) go back.
    const moves = existing.items
      .map((item) => {
        const next = items.find((entry) => entry.variant.sku === item.variant.sku);
        return { item, delta: item.quantity - (next?.quantity ?? 0) };
      })
      .filter((move) => move.delta !== 0);
    if (moves.length) {
      await this.moveStock(moves, `Order ${existing.orderNumber} adjusted`, actorId);
    }
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shippingCost = body.shippingCost ?? existing.shippingCost;
    const discount = body.discount ?? existing.discount ?? 0;
    const tax = body.tax ?? existing.tax ?? 0;
    const total = Math.max(0, subtotal - discount + shippingCost + tax);
    const order = await this.orderRepo.update(orderId, {
      items,
      subtotal,
      shippingCost,
      discount,
      tax,
      total,
      $push: {
        activityLog: this.activity("adjust", "Order totals or items were adjusted", actor),
      },
    });
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    return order;
  }

  async refundOrder(orderId: string, restock: boolean, actorId?: string) {
    const existing = await this.requireOrder(orderId);
    if (existing.paymentStatus === "refunded") {
      throw new ApiError(400, "Order is already refunded");
    }
    const actor = await this.actorName(actorId);
    // Stock that already went back (for example when the order was cancelled) is not added twice.
    const doRestock = restock && !existing.stockRestored;
    if (doRestock) {
      await this.moveStock(existing.items.map((item) => ({ item, delta: item.quantity })), `Order ${existing.orderNumber} refunded`, actorId);
    }
    const order = await this.orderRepo.update(orderId, {
      paymentStatus: "refunded",
      ...(doRestock ? { stockRestored: true } : {}),
      $push: {
        activityLog: this.activity(
          "refund",
          doRestock
            ? "Refund processed with inventory restock"
            : restock
              ? "Refund processed (items were already back in stock)"
              : "Refund processed",
          actor,
        ),
      },
    });
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    return order;
  }

  async getCartStats() {
    const cutoff = new Date(Date.now() - 6 * 60 * 60 * 1000);
    const [total, withItems, abandoned, followup] = await Promise.all([
      this.cartRepo.count(),
      this.cartRepo.count({ "items.0": { $exists: true } }),
      this.cartRepo.count({ isAbandoned: true, "items.0": { $exists: true } }),
      this.cartRepo.count({
        isAbandoned: false,
        "items.0": { $exists: true },
        lastActivity: { $lt: cutoff },
      }),
    ]);
    return { total, withItems, abandoned, followup };
  }

  async listCarts(query: {
    page?: number;
    limit?: number;
    search?: string;
    status?: "all" | "active" | "abandoned" | "followup";
    hours?: number;
  }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const hours = query.hours ?? 6;
    const filter: FilterQuery<ICart> = { "items.0": { $exists: true } };

    if (query.status === "active") {
      filter.isAbandoned = false;
    } else if (query.status === "abandoned") {
      filter.isAbandoned = true;
    } else if (query.status === "followup") {
      filter.isAbandoned = false;
      filter.lastActivity = { $lt: new Date(Date.now() - hours * 60 * 60 * 1000) };
    }

    if (query.search?.trim()) {
      const regex = new RegExp(escapeRegex(query.search.trim()), "i");
      const users = await this.userRepo.findAll({
        $or: [{ email: regex }, { name: regex }, { phone: regex }],
      });
      filter.user = { $in: users.map((user) => user._id) };
    }

    const [data, total] = await Promise.all([
      this.cartRepo.findAll(filter, {
        skip,
        limit,
        sort: { lastActivity: -1 },
        populate: CART_POPULATE,
      }),
      this.cartRepo.count(filter),
    ]);

    return { data, total, page, limit };
  }

  async getCartById(cartId: string) {
    const cart = await this.cartRepo.findById(cartId);
    if (!cart) {
      throw new ApiError(404, "Cart not found");
    }
    return cart;
  }

  async remindCart(cartId: string, reminder: 1 | 2 = 1) {
    const cart = await this.cartRepo.findById(cartId);
    if (!cart) {
      throw new ApiError(404, "Cart not found");
    }
    if (!cart.items.length) {
      throw new ApiError(400, "Cart is empty");
    }

    const userId =
      cart.user && typeof cart.user === "object" && "_id" in cart.user
        ? String((cart.user as { _id: unknown })._id)
        : String(cart.user);
    const user = await this.userRepo.findById(userId);
    if (!user?.email) {
      throw new ApiError(400, "Customer email is not available");
    }
    if (user.marketingEmailsEnabled === false) {
      throw new ApiError(400, "Customer unsubscribed from marketing emails");
    }

    const sent = await emailService.sendAbandonedCartEmail(user.email, cart, {
      reminder,
      userName: user.name,
      userId: String(user._id),
      language: user.preferredLanguage ?? "en",
    });
    if (!sent) {
      throw new ApiError(500, "Failed to send follow-up email");
    }

    const update =
      reminder === 1
        ? {
            isAbandoned: true,
            abandonedRemindersSent: Math.max(cart.abandonedRemindersSent ?? 0, 1),
            firstAbandonedEmailAt: new Date(),
          }
        : {
            isAbandoned: true,
            abandonedRemindersSent: 2,
            secondAbandonedEmailAt: new Date(),
          };

    await this.cartRepo.update(cartId, update);
    return {
      sent: true,
      cart: await this.cartRepo.findById(cartId),
    };
  }

  async listWishlists(query: { page?: number; limit?: number; search?: string }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const filter: FilterQuery<IWishlist> = { "products.0": { $exists: true } };

    if (query.search?.trim()) {
      const regex = new RegExp(escapeRegex(query.search.trim()), "i");
      const users = await this.userRepo.findAll({
        $or: [{ email: regex }, { name: regex }, { phone: regex }],
      });
      filter.user = { $in: users.map((user) => user._id) };
    }

    const [data, total] = await Promise.all([
      this.wishlistRepo.findAll(filter, {
        skip,
        limit,
        sort: { updatedAt: -1 },
        populate: WISHLIST_POPULATE,
      }),
      this.wishlistRepo.count(filter),
    ]);

    return { data, total, page, limit };
  }

  async listReviews(query: {
    page?: number;
    limit?: number;
    search?: string;
    productId?: string;
    rating?: number;
  }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const filter: FilterQuery<IReview> = {};
    if (query.productId) filter.product = query.productId;
    if (query.rating) filter.rating = query.rating;

    if (query.search?.trim()) {
      const regex = new RegExp(escapeRegex(query.search.trim()), "i");
      const users = await this.userRepo.findAll({
        $or: [{ email: regex }, { name: regex }],
      });
      filter.$or = [{ comment: regex }, { user: { $in: users.map((user) => user._id) } }];
    }

    const [data, total] = await Promise.all([
      this.reviewRepo.findAll(filter, {
        skip,
        limit,
        sort: { createdAt: -1 },
        populate: REVIEW_POPULATE,
      }),
      this.reviewRepo.count(filter),
    ]);

    return { data, total, page, limit };
  }

  async deleteReview(reviewId: string) {
    const review = await this.reviewRepo.findById(reviewId);
    if (!review) {
      throw new ApiError(404, "Review not found");
    }
    const productId =
      review.product && typeof review.product === "object" && "_id" in review.product
        ? String((review.product as { _id: unknown })._id)
        : String(review.product);

    await this.reviewRepo.delete(reviewId);
    await syncProductRating(this.reviewRepo, this.productRepo, productId);
  }

  async getCustomer(userId: string) {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new ApiError(404, "User not found");
    }

    const cartDoc = await this.cartRepo.findOne({ user: userId });
    const wishlistDoc = await this.wishlistRepo.findOne({ user: userId });

    const [orders, cart, wishlist, reviews] = await Promise.all([
      this.orderRepo.findAll({ user: userId }, { limit: 20, sort: { createdAt: -1 } }),
      cartDoc ? this.cartRepo.findById(String(cartDoc._id)) : Promise.resolve(null),
      wishlistDoc ? this.wishlistRepo.findById(String(wishlistDoc._id)) : Promise.resolve(null),
      this.reviewRepo.findAll(
        { user: userId },
        { limit: 20, sort: { createdAt: -1 }, populate: REVIEW_POPULATE },
      ),
    ]);

    const paidOrders = orders.filter((order) => order.paymentStatus === "paid");
    const { password: _password, ...safeUser } = user as unknown as {
      password?: string;
    } & Record<string, unknown>;
    void _password;

    return {
      user: safeUser,
      orders,
      cart,
      wishlist,
      reviews,
      stats: {
        orderCount: orders.length,
        totalSpent: paidOrders.reduce((sum, order) => sum + order.total, 0),
        cartItems: cart?.items.length ?? 0,
        wishlistItems: wishlist?.products.length ?? 0,
        reviewCount: reviews.length,
      },
    };
  }

  private async requireOrder(orderId: string) {
    const order = await this.orderRepo.findById(orderId);
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    return order;
  }

  /**
   * Puts order items back on the shelf (delta > 0) or takes more off (delta < 0), in one
   * transaction with a stock-history row each. Fails without changing anything when a
   * variant does not have enough stock left.
   */
  private async moveStock(
    moves: Array<{ item: IOrder["items"][number]; delta: number }>,
    reason: string,
    actorId?: string,
  ) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        for (const { item, delta } of moves) {
          const productId =
            item.product && typeof item.product === "object" && "_id" in item.product
              ? String((item.product as { _id: unknown })._id)
              : String(item.product);
          const updated = await this.productRepo.updateStock(productId, item.variant.sku, delta, session);
          if (!updated) {
            throw new ApiError(400, delta < 0 ? `Insufficient stock for SKU ${item.variant.sku}` : `Variant ${item.variant.sku} no longer exists`);
          }
          const newStock = updated.variants.find((variant) => variant.sku === item.variant.sku)?.stock ?? 0;
          await this.stockHistoryRepo?.create(
            {
              product: productId as never,
              sku: item.variant.sku,
              type: delta > 0 ? "return" : "sale",
              previousStock: newStock - delta,
              newStock,
              quantity: Math.abs(delta),
              reason,
              ...(actorId ? { performedBy: actorId as never } : {}),
            },
            session,
          );
        }
      });
    } finally {
      await session.endSession();
    }
  }

  private activity(type: string, message: string, actor?: string): IOrderActivity {
    return { type, message, actor, createdAt: new Date() };
  }

  private async actorName(userId?: string) {
    if (!userId) return "admin";
    const user = await this.userRepo.findById(userId);
    return user?.name ?? userId;
  }

  private slaCutoff() {
    return new Date(Date.now() - SLA_HOURS * 60 * 60 * 1000);
  }

  private async buildOrderFilter(query: AdminOrderListQuery): Promise<FilterQuery<IOrder>> {
    const filter: FilterQuery<IOrder> = {};
    const and: FilterQuery<IOrder>[] = [];

    if (query.status) filter.status = query.status;
    if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
    if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;
    if (query.country) {
      filter["shippingAddress.country"] = new RegExp(`^${escapeRegex(query.country)}$`, "i");
    }
    if (query.carrier) {
      filter.carrier = new RegExp(`^${escapeRegex(query.carrier)}$`, "i");
    }

    const createdAt: { $gte?: Date; $lte?: Date; $lt?: Date } = {};
    if (query.from) createdAt.$gte = new Date(query.from);
    if (query.to) {
      const end = new Date(query.to);
      end.setHours(23, 59, 59, 999);
      createdAt.$lte = end;
    }

    if (query.preset === "today_unfulfilled") {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      createdAt.$gte = start;
      filter.status = { $in: UNFULFILLED_STATUSES };
    } else if (query.preset === "high_value") {
      filter.total = { $gte: HIGH_VALUE_TOTAL };
    } else if (query.preset === "pending_refunds") {
      filter.paymentStatus = "refunded";
    } else if (query.preset === "overdue") {
      createdAt.$lt = this.slaCutoff();
      filter.status = { $in: UNFULFILLED_STATUSES };
    }

    if (Object.keys(createdAt).length > 0) {
      filter.createdAt = createdAt;
    }

    if (query.search?.trim()) {
      const term = escapeRegex(query.search.trim());
      const regex = new RegExp(term, "i");
      const users = await this.userRepo.findAll({
        $or: [{ email: regex }, { name: regex }, { phone: regex }],
      });
      and.push({
        $or: [
          { orderNumber: regex },
          { trackingNumber: regex },
          { "shippingAddress.fullName": regex },
          { "shippingAddress.phone": regex },
          { "items.variant.sku": regex },
          { "items.name": regex },
          { user: { $in: users.map((user) => user._id) } },
        ],
      });
    }

    if (and.length > 0) {
      filter.$and = and;
    }

    return filter;
  }
}
