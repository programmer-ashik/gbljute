import { Router } from "express";
import { reviewController } from "../container.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  getReviewsQuerySchema,
  createReviewSchema,
  updateReviewSchema,
  reviewParamsSchema,
} from "../validations/review.validation.js";

const router = Router();

router.get("/", validate(getReviewsQuerySchema), reviewController.getReviewsByProduct);
router.post(
  "/",
  authMiddleware,
  validate(createReviewSchema),
  reviewController.createReview,
);
router.patch(
  "/:id",
  authMiddleware,
  validate(updateReviewSchema),
  reviewController.updateReview,
);
router.delete(
  "/:id",
  authMiddleware,
  validate(reviewParamsSchema),
  reviewController.deleteReview,
);

export default router;
