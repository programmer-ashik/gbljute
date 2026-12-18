import { Request, Response } from "express";
import { OrderService } from "../services/order.service.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { param } from "../utils/params.js";
import { createOrderSchema } from "../validations/order.validation.js";
import { canSeePrices } from "../utils/price-access.js";
import { hasPermission } from "../utils/permissions.js";

export class OrderController {
  constructor(private orderService: OrderService) {}

  getOrders = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const { page = 1, limit = 10 } = req.query;
    const language = req.language ?? "en";
    const orders = await this.orderService.getOrdersByUser(
      req.user.id,
      Number(page),
      Number(limit),
      language,
    );
    res.status(200).json({ success: true, data: orders });
  });

  getOrderById = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    // Staff with order rights may open any order; everyone else only their own.
    const userId = (await hasPermission(req.user, "orders:view")) ? undefined : req.user.id;
    const order = await this.orderService.getOrderById(
      param(req, "id"),
      userId,
      req.language ?? "en",
    );
    res.status(200).json({ success: true, data: order });
  });

  createOrder = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    if (!(await canSeePrices(req.user))) {
      throw new ApiError(
        403,
        "Your trade account is waiting for approval. You can request a quotation in the meantime.",
        "BUYER_NOT_APPROVED",
      );
    }
    const validated = createOrderSchema.parse({ body: req.body }).body;
    const order = await this.orderService.createOrder(
      req.user.id,
      validated.shippingAddress,
      validated.shippingCost,
      {
        paymentMethod: validated.paymentMethod,
        vatId: validated.vatId,
        currency: validated.currency,
      },
    );
    await this.orderService.applySalesCountForPaidOrCompleted(order);
    res.status(201).json({ success: true, data: order });
  });
}
