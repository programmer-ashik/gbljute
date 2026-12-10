import mongoose from "mongoose";
import { ReviewRepository } from "../repositories/review.repository.js";
import { ProductRepository } from "../repositories/product.repository.js";
import { OrderRepository } from "../repositories/order.repository.js";
import { ApiError } from "../utils/api-error.js";

export class ReviewService {
  constructor(
    private reviewRepo: ReviewRepository,
    private productRepo: ProductRepository,
    private orderRepo: OrderRepository,
  ) {}

  async getReviewsByProduct(productId: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.reviewRepo.findAll(
        { product: productId },
        { skip, limit, sort: { createdAt: -1 }, populate: [{ path: "user", select: "name" }] },
      ),
      this.reviewRepo.count({ product: productId }),
    ]);
    return { data, total, page, limit };
  }

  async createReview(
    userId: string,
    productId: string,
    data: { rating: number; comment?: string },
  ) {
    if (data.rating < 1 || data.rating > 5) {
      throw new ApiError(400, "Rating must be between 1 and 5");
    }

    const product = await this.productRepo.findById(productId);
    if (!product) {
      throw new ApiError(404, "Product not found");
    }

    const alreadyReviewed = await this.reviewRepo.exists({
      user: userId,
      product: productId,
    });
    if (alreadyReviewed) {
      throw new ApiError(409, "You have already reviewed this product");
    }

    const isVerifiedPurchase = await this.orderRepo.exists({
      user: userId,
      "items.product": productId,
      status: { $in: ["paid", "processing", "shipped", "delivered"] },
    });

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const review = await this.reviewRepo.create(
        {
          user: userId as never,
          product: productId as never,
          rating: data.rating,
          comment: data.comment,
          isVerifiedPurchase,
        },
        session,
      );

      const totalReviews = product.totalReviews + 1;
      const averageRating =
        (product.averageRating * product.totalReviews + data.rating) /
        totalReviews;

      await this.productRepo.update(
        productId,
        { averageRating, totalReviews },
        { session },
      );

      await session.commitTransaction();
      return review;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async updateReview(
    id: string,
    userId: string,
    data: { rating?: number; comment?: string },
  ) {
    const review = await this.reviewRepo.findById(id);
    if (!review) {
      throw new ApiError(404, "Review not found");
    }
    if (String(review.user) !== userId) {
      throw new ApiError(403, "Forbidden");
    }

    const updated = await this.reviewRepo.update(id, data);
    const remaining = await this.reviewRepo.findAll({ product: review.product });
    const totalReviews = remaining.length;
    const averageRating =
      totalReviews === 0
        ? 0
        : remaining.reduce((sum, item) => sum + item.rating, 0) / totalReviews;

    await this.productRepo.update(String(review.product), {
      averageRating,
      totalReviews,
    });

    return updated;
  }

  async deleteReview(id: string, userId: string) {
    const review = await this.reviewRepo.findById(id);
    if (!review) {
      throw new ApiError(404, "Review not found");
    }
    if (String(review.user) !== userId) {
      throw new ApiError(403, "Forbidden");
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      await this.reviewRepo.delete(id);
      const remaining = await this.reviewRepo.findAll({ product: review.product });
      const totalReviews = remaining.length;
      const averageRating =
        totalReviews === 0
          ? 0
          : remaining.reduce((sum, item) => sum + item.rating, 0) / totalReviews;

      await this.productRepo.update(
        String(review.product),
        { averageRating, totalReviews },
        { session },
      );

      await session.commitTransaction();
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }
}
