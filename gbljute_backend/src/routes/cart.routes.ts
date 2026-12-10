import { Router } from "express";
import { cartController } from "../container.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  addCartItemSchema,
  updateCartItemSchema,
  cartItemParamsSchema,
} from "../validations/cart.validation.js";

const router = Router();

router.use(authMiddleware);

router.get("/", cartController.getCart);
router.post("/items", validate(addCartItemSchema), cartController.addItem);
router.patch(
  "/items/:sku",
  validate(updateCartItemSchema),
  cartController.updateItem,
);
router.delete(
  "/items/:sku",
  validate(cartItemParamsSchema),
  cartController.removeItem,
);
router.delete("/", cartController.clearCart);

export default router;
