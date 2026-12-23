import mongoose from "mongoose";
import { OrderRepository } from "../repositories/order.repository.js";
import { CartRepository } from "../repositories/cart.repository.js";
import { ProductRepository } from "../repositories/product.repository.js";
import { StockHistoryRepository } from "../repositories/stock-history.repository.js";
import { UserRepository } from "../repositories/user.repository.js";
import { emailService } from "./email.service.js";
import { ApiError } from "../utils/api-error.js";
import { IOrder, IOrderItem, IShippingAddress, OrderStatus } from "../models/order.model.js";
import { PreferredLanguage } from "../models/user.model.js";
import { getOrderStatusLabel } from "../utils/language.util.js";
import { incrementSalesIfNewlyPaidOrCompleted } from "../utils/order-sales.js";
import { settingsService } from "./settings.service.js";
import { customerOrderView } from "../utils/order-tracking.js";

export class OrderService {
  constructor(
    private orderRepo: OrderRepository,
    private cartRepo: CartRepository,
    private productRepo: ProductRepository,
    private stockHistoryRepo: StockHistoryRepository,
    private userRepo: UserRepository,
  ) {}

  private withStatusLabel(order: IOrder, language: PreferredLanguage) {
    return {
      ...order,
      statusLabel: getOrderStatusLabel(order.status, language),
    };
  }

  async getOrderById(
    id: string,
    userId?: string,
    language: PreferredLanguage = "en",
  ) {
    const order = await this.orderRepo.findById(id);
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    const ownerId =
      order.user && typeof order.user === "object" && "_id" in order.user
        ? String((order.user as { _id: unknown })._id)
        : String(order.user);
    if (userId && ownerId !== userId) {
      throw new ApiError(403, "Forbidden");
    }
    // A buyer reading their own order never gets staff notes or the internal activity log.
    return userId ? customerOrderView(this.withStatusLabel(order, language)) : this.withStatusLabel(order, language);
  }

  async getOrdersByUser(
    userId: string,
    page = 1,
    limit = 10,
    language: PreferredLanguage = "en",
  ) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.orderRepo.findAll(
        { user: userId },
        { skip, limit, sort: { createdAt: -1 } },
      ),
      this.orderRepo.count({ user: userId }),
    ]);
    return {
      data: data.map((order) => customerOrderView(this.withStatusLabel(order, language))),
      total,
      page,
      limit,
    };
  }

  async createOrder(
    userId: string,
    shippingAddress: IShippingAddress,
    shippingCost = 0,
    options: {
      paymentMethod?: IOrder["paymentMethod"];
      vatId?: string;
      currency?: IOrder["currency"];
    } = {},
  ) {
    const settings = await settingsService.get();
    const b2b = settings.businessMode?.b2b !== false;
    const b2c = settings.businessMode?.b2c !== false;
    let currency = options.currency ?? "EUR";
    let paymentMethod = options.paymentMethod ?? "card";

    if (b2b && !b2c) {
      currency = "USDT";
      paymentMethod = "usdt";
    } else if (b2c && currency === "USDT") {
      currency = "EUR";
    }

    if (!b2c && paymentMethod !== "usdt") {
      throw new ApiError(400, "B2B orders can only be paid in USDT", "USDT_REQUIRED");
    }
    const cart = await this.cartRepo.findOne({ user: userId });
    if (!cart || cart.items.length === 0) {
      throw new ApiError(400, "Cart is empty");
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const orderItems: IOrderItem[] = [];

      for (const item of cart.items) {
        const product = await this.productRepo.findById(String(item.product));
        if (!product) {
          throw new ApiError(404, "Product not found");
        }

        const variant = product.variants.find((entry) => entry.sku === item.variant.sku);
        if (!variant || variant.stock < item.quantity) {
          throw new ApiError(400, `Insufficient stock for SKU ${item.variant.sku}`);
        }

        orderItems.push({
          product: item.product,
          name: product.name,
          variant: item.variant,
          quantity: item.quantity,
          price: variant.price,
        });

        const updated = await this.productRepo.updateStock(
          String(product._id),
          item.variant.sku,
          -item.quantity,
          session,
        );

        if (!updated) {
          throw new ApiError(400, "Failed to reduce stock");
        }

        await this.stockHistoryRepo.create(
          {
            product: item.product,
            sku: item.variant.sku,
            type: "sale",
            previousStock: variant.stock,
            newStock: variant.stock - item.quantity,
            quantity: item.quantity,
          },
          session,
        );
      }

      const subtotal = orderItems.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0,
      );

      const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();

      const order = await this.orderRepo.create(
        {
          user: userId as never,
          orderNumber: `ORD-${datePart}-${randomPart}`,
          items: orderItems,
          shippingAddress,
          status: "pending",
          paymentStatus: "pending",
          paymentMethod,
          currency,
          subtotal,
          shippingCost,
          tax: 0,
          discount: 0,
          total: subtotal + shippingCost,
          billingAddress: shippingAddress,
          partiallyFulfilled: false,
          internalNotes: options.vatId
            ? [
                {
                  text: `EU VAT ID (reverse charge): ${options.vatId}`,
                  author: "system",
                  createdAt: new Date(),
                },
              ]
            : [],
          activityLog: [
            {
              type: "created",
              message: options.vatId
                ? `Order created with EU VAT ID ${options.vatId}`
                : "Order created",
              createdAt: new Date(),
            },
          ],
        },
        session,
      );

      await this.cartRepo.update(
        String(cart._id),
        { items: [], lastActivity: new Date(), isAbandoned: false },
        { session },
      );

      await session.commitTransaction();

      const user = await this.userRepo.findById(userId);
      const language = user?.preferredLanguage ?? "en";
      if (user?.email) {
        await emailService.sendOrderConfirmation(user.email, order, language);
      }

      return customerOrderView(this.withStatusLabel(order, language));
    } catch (error) {
      await session.abortTransaction();
      // Another checkout changed the same stock at the same moment: tell the buyer plainly.
      const labels = (error as { errorLabels?: string[] } | null)?.errorLabels ?? [];
      if (labels.includes("TransientTransactionError") || (error as { code?: number } | null)?.code === 112) {
        throw new ApiError(409, "Stock changed while you were checking out. Please review your cart and try again.", "STOCK_CHANGED");
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async updateOrderStatus(
    id: string,
    status: OrderStatus,
    language: PreferredLanguage = "en",
  ) {
    const order = await this.orderRepo.findById(id);
    if (!order) {
      throw new ApiError(404, "Order not found");
    }

    if (order.status === "cancelled") {
      throw new ApiError(400, "Cancelled orders cannot be updated");
    }

    const updated = await this.orderRepo.update(id, { status });
    if (!updated) {
      throw new ApiError(404, "Order not found");
    }
    await incrementSalesIfNewlyPaidOrCompleted(this.productRepo, order, updated);
    return this.withStatusLabel(updated, language);
  }

  async applySalesCountForPaidOrCompleted(
    next: Pick<IOrder, "items" | "status" | "paymentStatus">,
    previous: { status: string; paymentStatus: string } = {
      status: "pending",
      paymentStatus: "pending",
    },
  ) {
    await incrementSalesIfNewlyPaidOrCompleted(this.productRepo, previous, next);
  }
}
