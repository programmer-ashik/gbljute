import { Router } from "express";
import { adminController } from "../container.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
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

router.use(authMiddleware, authorize("admin"));

router.get("/dashboard", adminController.getDashboard);
router.patch(
  "/users/:id/role",
  validate(adminUserRoleSchema),
  adminController.updateUserRole,
);
router.get("/orders/stats", adminController.getOrderStats);
router.get(
  "/orders",
  validate(adminOrdersQuerySchema),
  adminController.getOrders,
);
router.get(
  "/orders/:id",
  validate(orderParamsSchema),
  adminController.getOrderById,
);
router.patch(
  "/orders/:id/status",
  validate(adminOrderStatusSchema),
  adminController.updateOrderStatus,
);
router.patch(
  "/orders/:id/payment",
  validate(adminPaymentStatusSchema),
  adminController.updatePaymentStatus,
);
router.patch(
  "/orders/:id/tracking",
  validate(adminOrderTrackingSchema),
  adminController.updateOrderTracking,
);
router.patch(
  "/orders/:id/address",
  validate(adminOrderAddressSchema),
  adminController.updateOrderAddress,
);
router.patch(
  "/orders/:id/fulfillment",
  validate(adminOrderFulfillmentSchema),
  adminController.updateOrderFulfillment,
);
router.patch(
  "/orders/:id/adjust",
  validate(adminOrderAdjustSchema),
  adminController.adjustOrder,
);
router.post(
  "/orders/:id/notes",
  validate(adminOrderNoteSchema),
  adminController.addOrderNote,
);
router.post(
  "/orders/:id/notify",
  validate(adminOrderNotifySchema),
  adminController.notifyCustomer,
);
router.post(
  "/orders/:id/refund",
  validate(adminOrderRefundSchema),
  adminController.refundOrder,
);
router.get("/carts/stats", adminController.getCartStats);
router.get(
  "/carts",
  validate(adminCartsQuerySchema),
  adminController.getCarts,
);
router.get(
  "/carts/:id",
  validate(orderParamsSchema),
  adminController.getCartById,
);
router.post(
  "/carts/:id/remind",
  validate(adminCartRemindSchema),
  adminController.remindCart,
);
router.get(
  "/wishlists",
  validate(adminWishlistsQuerySchema),
  adminController.getWishlists,
);
router.get(
  "/reviews",
  validate(adminReviewsQuerySchema),
  adminController.getReviews,
);
router.delete(
  "/reviews/:id",
  validate(orderParamsSchema),
  adminController.deleteReview,
);
router.get(
  "/customers/:id",
  validate(orderParamsSchema),
  adminController.getCustomer,
);
router.post("/stock", validate(adjustStockSchema), adminController.adjustStock);
router.get(
  "/stock/:productId",
  validate(stockHistoryParamsSchema),
  adminController.getStockHistory,
);
router.get(
  "/abandoned-carts",
  validate(abandonedCartQuerySchema),
  adminController.getAbandonedCarts,
);
router.post(
  "/abandoned-carts/process",
  validate(abandonedCartQuerySchema),
  adminController.processAbandonedCarts,
);

export default router;
