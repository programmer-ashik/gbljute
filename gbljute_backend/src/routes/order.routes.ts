import { Router } from "express";
import { orderController } from "../container.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  createOrderSchema,
  orderParamsSchema,
  getOrdersQuerySchema,
} from "../validations/order.validation.js";

const router = Router();

router.use(authMiddleware);

router.get("/", validate(getOrdersQuerySchema), orderController.getOrders);
router.get("/:id", validate(orderParamsSchema), orderController.getOrderById);
router.post("/", validate(createOrderSchema), orderController.createOrder);

export default router;
