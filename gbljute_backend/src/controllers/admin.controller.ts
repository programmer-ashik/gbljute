import { Request, Response } from "express";
import { AdminService } from "../services/admin.service.js";
import { StockService } from "../services/stock.service.js";
import { CartService } from "../services/cart.service.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { param } from "../utils/params.js";
import { assertCanManageUser } from "../utils/user-guard.js";
import {
  adminUserRoleSchema,
  adminOrderStatusSchema,
  adminPaymentStatusSchema,
  adminOrdersQuerySchema,
  adminOrderTrackingSchema,
  adminOrderAddressSchema,
  adminOrderFulfillmentSchema,
  adminOrderNoteSchema,
  adminOrderNotifySchema,
  adminOrderAdjustSchema,
  adminOrderRefundSchema,
  adminCartsQuerySchema,
  adminCartRemindSchema,
  adminWishlistsQuerySchema,
  adminReviewsQuerySchema,
  adjustStockSchema,
} from "../validations/admin.validation.js";

export class AdminController {
  constructor(
    private adminService: AdminService,
    private stockService: StockService,
    private cartService: CartService,
  ) {}

  getDashboard = asyncHandler(async (_req: Request, res: Response) => {
    const stats = await this.adminService.getDashboardStats();
    res.status(200).json({ success: true, data: stats });
  });

  updateUserRole = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminUserRoleSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    await assertCanManageUser(req.user, param(req, "id"), { kind: "update", role: validated.role });
    const user = await this.adminService.updateUserRole(
      param(req, "id"),
      validated.role,
    );
    res.status(200).json({ success: true, data: user });
  });

  updateOrderStatus = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminOrderStatusSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const order = await this.adminService.updateOrderStatus(
      param(req, "id"),
      validated.status,
      req.language ?? "en",
      req.user?.id,
    );
    res.status(200).json({ success: true, data: order });
  });

  updatePaymentStatus = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminPaymentStatusSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const order = await this.adminService.updateOrderPaymentStatus(
      param(req, "id"),
      validated.paymentStatus,
      req.user?.id,
    );
    res.status(200).json({ success: true, data: order });
  });

  getOrders = asyncHandler(async (req: Request, res: Response) => {
    const query = adminOrdersQuerySchema.parse({ query: req.query }).query;
    const orders = await this.adminService.getOrders(query, req.language ?? "en");
    res.status(200).json({ success: true, data: orders });
  });

  getOrderStats = asyncHandler(async (_req: Request, res: Response) => {
    const stats = await this.adminService.getOrderStats();
    res.status(200).json({ success: true, data: stats });
  });

  getOrderById = asyncHandler(async (req: Request, res: Response) => {
    const order = await this.adminService.getOrderById(
      param(req, "id"),
      req.language ?? "en",
    );
    res.status(200).json({ success: true, data: order });
  });

  updateOrderTracking = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminOrderTrackingSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const order = await this.adminService.updateOrderTracking(
      param(req, "id"),
      validated,
      req.user?.id,
    );
    res.status(200).json({ success: true, data: order });
  });

  updateOrderAddress = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminOrderAddressSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const order = await this.adminService.updateOrderAddress(
      param(req, "id"),
      validated.type,
      validated.address,
      req.user?.id,
    );
    res.status(200).json({ success: true, data: order });
  });

  updateOrderFulfillment = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminOrderFulfillmentSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const order = await this.adminService.updateOrderFulfillment(
      param(req, "id"),
      validated.partiallyFulfilled,
      req.user?.id,
    );
    res.status(200).json({ success: true, data: order });
  });

  addOrderNote = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminOrderNoteSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const order = await this.adminService.addOrderNote(
      param(req, "id"),
      validated.text,
      req.user?.id,
    );
    res.status(200).json({ success: true, data: order });
  });

  notifyCustomer = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminOrderNotifySchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const result = await this.adminService.notifyCustomer(
      param(req, "id"),
      validated,
      req.user?.id,
      req.language ?? "en",
    );
    res.status(200).json({ success: true, data: result });
  });

  adjustOrder = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminOrderAdjustSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const order = await this.adminService.adjustOrder(
      param(req, "id"),
      validated,
      req.user?.id,
    );
    res.status(200).json({ success: true, data: order });
  });

  refundOrder = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminOrderRefundSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const order = await this.adminService.refundOrder(
      param(req, "id"),
      validated.restock,
      req.user?.id,
    );
    res.status(200).json({ success: true, data: order });
  });

  getCartStats = asyncHandler(async (_req: Request, res: Response) => {
    const stats = await this.adminService.getCartStats();
    res.status(200).json({ success: true, data: stats });
  });

  getCarts = asyncHandler(async (req: Request, res: Response) => {
    const query = adminCartsQuerySchema.parse({ query: req.query }).query;
    const carts = await this.adminService.listCarts(query);
    res.status(200).json({ success: true, data: carts });
  });

  getCartById = asyncHandler(async (req: Request, res: Response) => {
    const cart = await this.adminService.getCartById(param(req, "id"));
    res.status(200).json({ success: true, data: cart });
  });

  remindCart = asyncHandler(async (req: Request, res: Response) => {
    const validated = adminCartRemindSchema.parse({
      params: req.params,
      body: req.body ?? {},
    }).body;
    const result = await this.adminService.remindCart(
      param(req, "id"),
      validated.reminder as 1 | 2,
    );
    res.status(200).json({ success: true, data: result });
  });

  getWishlists = asyncHandler(async (req: Request, res: Response) => {
    const query = adminWishlistsQuerySchema.parse({ query: req.query }).query;
    const wishlists = await this.adminService.listWishlists(query);
    res.status(200).json({ success: true, data: wishlists });
  });

  getReviews = asyncHandler(async (req: Request, res: Response) => {
    const query = adminReviewsQuerySchema.parse({ query: req.query }).query;
    const reviews = await this.adminService.listReviews(query);
    res.status(200).json({ success: true, data: reviews });
  });

  deleteReview = asyncHandler(async (req: Request, res: Response) => {
    await this.adminService.deleteReview(param(req, "id"));
    res.status(200).json({ success: true, data: { deleted: true } });
  });

  getCustomer = asyncHandler(async (req: Request, res: Response) => {
    const customer = await this.adminService.getCustomer(param(req, "id"));
    res.status(200).json({ success: true, data: customer });
  });

  adjustStock = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const validated = adjustStockSchema.parse({ body: req.body }).body;
    const result = await this.stockService.adjustStock({
      ...validated,
      performedBy: req.user.id,
    });
    res.status(200).json({ success: true, data: result });
  });

  getStockHistory = asyncHandler(async (req: Request, res: Response) => {
    const { page = 1, limit = 20 } = req.query;
    const history = await this.stockService.getHistory(
      param(req, "productId"),
      Number(page),
      Number(limit),
    );
    res.status(200).json({ success: true, data: history });
  });

  getAbandonedCarts = asyncHandler(async (req: Request, res: Response) => {
    const hours = Number(req.query.hours ?? 6);
    const carts = await this.cartService.getAbandonedCarts(hours);
    res.status(200).json({ success: true, data: carts });
  });

  processAbandonedCarts = asyncHandler(async (req: Request, res: Response) => {
    const hours = Number(req.query.hours ?? 6);
    const result = await this.cartService.processAbandonedCarts(hours);
    res.status(200).json({ success: true, data: result });
  });
}
