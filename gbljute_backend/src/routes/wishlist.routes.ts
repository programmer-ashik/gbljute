import { Router } from "express";
import { wishlistController } from "../container.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  addWishlistItemSchema,
  wishlistProductParamsSchema,
} from "../validations/wishlist.validation.js";

const router = Router();

router.use(authMiddleware);

router.get("/", wishlistController.getWishlist);
router.get(
  "/products/:productId",
  validate(wishlistProductParamsSchema),
  wishlistController.checkProduct,
);
router.post(
  "/products",
  validate(addWishlistItemSchema),
  wishlistController.addProduct,
);
router.delete(
  "/products/:productId",
  validate(wishlistProductParamsSchema),
  wishlistController.removeProduct,
);

export default router;
