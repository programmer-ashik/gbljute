import { Router } from "express";
import { adminController } from "../container.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { requirePermission } from "../middlewares/permission.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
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
  stockHistoryParamsSchema,
  abandonedCartQuerySchema,
} from "../validations/admin.validation.js";
import { orderParamsSchema } from "../validations/order.validation.js";

const router = Router();

router.use(authMiddleware);

router.get("/dashboard", requirePermission("dashboard:view"), adminController.getDashboard);
router.patch(
  "/users/:id/role", requirePermission("staff:edit"),
  validate(adminUserRoleSchema),
  adminController.updateUserRole,
);
router.get("/orders/stats", requirePermission("orders:view"), adminController.getOrderStats);
router.get(
  "/orders", requirePermission("orders:view"),
  validate(adminOrdersQuerySchema),
  adminController.getOrders,
);
router.get(
  "/orders/:id", requirePermission("orders:view"),
  validate(orderParamsSchema),
  adminController.getOrderById,
);
router.patch(
  "/orders/:id/status", requirePermission("orders:edit"),
  validate(adminOrderStatusSchema),
  adminController.updateOrderStatus,
);
router.patch(
  "/orders/:id/payment", requirePermission("orders:edit"),
  validate(adminPaymentStatusSchema),
  adminController.updatePaymentStatus,
);
router.patch(
  "/orders/:id/tracking", requirePermission("orders:edit"),
  validate(adminOrderTrackingSchema),
  adminController.updateOrderTracking,
);
router.patch(
  "/orders/:id/address", requirePermission("orders:edit"),
  validate(adminOrderAddressSchema),
  adminController.updateOrderAddress,
);
router.patch(
  "/orders/:id/fulfillment", requirePermission("orders:edit"),
  validate(adminOrderFulfillmentSchema),
  adminController.updateOrderFulfillment,
);
router.patch(
  "/orders/:id/adjust", requirePermission("orders:edit"),
  validate(adminOrderAdjustSchema),
  adminController.adjustOrder,
);
router.post(
  "/orders/:id/notes", requirePermission("orders:edit"),
  validate(adminOrderNoteSchema),
  adminController.addOrderNote,
);
router.post(
  "/orders/:id/notify", requirePermission("orders:edit"),
  validate(adminOrderNotifySchema),
  adminController.notifyCustomer,
);
router.post(
  "/orders/:id/refund", requirePermission("orders:edit"),
  validate(adminOrderRefundSchema),
  adminController.refundOrder,
);
router.get("/carts/stats", requirePermission("orders:view"), adminController.getCartStats);
router.get(
  "/carts", requirePermission("orders:view"),
  validate(adminCartsQuerySchema),
  adminController.getCarts,
);
router.get(
  "/carts/:id", requirePermission("orders:view"),
  validate(orderParamsSchema),
  adminController.getCartById,
);
router.post(
  "/carts/:id/remind", requirePermission("orders:edit"),
  validate(adminCartRemindSchema),
  adminController.remindCart,
);
router.get(
  "/wishlists", requirePermission("orders:view"),
  validate(adminWishlistsQuerySchema),
  adminController.getWishlists,
);
router.get(
  "/reviews", requirePermission("reviews:view"),
  validate(adminReviewsQuerySchema),
  adminController.getReviews,
);
router.delete(
  "/reviews/:id", requirePermission("reviews:edit"),
  validate(orderParamsSchema),
  adminController.deleteReview,
);
router.get(
  "/customers/:id", requirePermission("customers:view"),
  validate(orderParamsSchema),
  adminController.getCustomer,
);
router.post("/stock", requirePermission("products:edit"), validate(adjustStockSchema), adminController.adjustStock);
router.get(
  "/stock/:productId", requirePermission("products:view"),
  validate(stockHistoryParamsSchema),
  adminController.getStockHistory,
);
router.get(
  "/abandoned-carts", requirePermission("orders:view"),
  validate(abandonedCartQuerySchema),
  adminController.getAbandonedCarts,
);
router.post(
  "/abandoned-carts/process", requirePermission("orders:edit"),
  validate(abandonedCartQuerySchema),
  adminController.processAbandonedCarts,
);

export default router;
