import { Request, Response } from "express";
import { ReviewService } from "../services/review.service.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { param } from "../utils/params.js";
import { createReviewSchema, updateReviewSchema } from "../validations/review.validation.js";

export class ReviewController {
  constructor(private reviewService: ReviewService) {}

  getReviewsByProduct = asyncHandler(async (req: Request, res: Response) => {
    const { productId, page = 1, limit = 10 } = req.query;
    const reviews = await this.reviewService.getReviewsByProduct(
      String(productId),
      Number(page),
      Number(limit),
    );
    res.status(200).json({ success: true, data: reviews });
  });

  createReview = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const validated = createReviewSchema.parse({ body: req.body }).body;
    const review = await this.reviewService.createReview(
      req.user.id,
      validated.productId,
      { rating: validated.rating, comment: validated.comment },
    );
    res.status(201).json({ success: true, data: review });
  });

  updateReview = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const validated = updateReviewSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const review = await this.reviewService.updateReview(
      param(req, "id"),
      req.user.id,
      validated,
    );
    res.status(200).json({ success: true, data: review });
  });

  deleteReview = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    await this.reviewService.deleteReview(param(req, "id"), req.user.id);
    res.status(204).json({ success: true });
  });
}
