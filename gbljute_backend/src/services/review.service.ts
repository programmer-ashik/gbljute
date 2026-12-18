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

    const review = await this.reviewRepo.create({
      user: userId as never,
      product: productId as never,
      rating: data.rating,
      comment: data.comment,
      isVerifiedPurchase,
    });
    await syncProductRating(this.reviewRepo, this.productRepo, productId);
    return review;
  }

  async updateReview(
    id: string,
    userId: string,
    data: { rating?: number; comment?: string },
  ) {
    const review = await this.ownReview(id, userId);
    if (data.rating !== undefined && (data.rating < 1 || data.rating > 5)) {
      throw new ApiError(400, "Rating must be between 1 and 5");
    }
    const updated = await this.reviewRepo.update(id, data);
    await syncProductRating(this.reviewRepo, this.productRepo, String(review.product));
    return updated;
  }

  async deleteReview(id: string, userId: string) {
    const review = await this.ownReview(id, userId);
    await this.reviewRepo.delete(id);
    await syncProductRating(this.reviewRepo, this.productRepo, String(review.product));
  }

  /** The review, unpopulated, if it belongs to this user. */
  private async ownReview(id: string, userId: string) {
    // findOne is not populated, so user and product stay plain ids.
    const review = await this.reviewRepo.findOne({ _id: id });
    if (!review) {
      throw new ApiError(404, "Review not found");
    }
    if (String(review.user) !== userId) {
      throw new ApiError(403, "Forbidden");
    }
    return review;
  }
}

/**
 * Recount a product's rating from its reviews. Recounting (rather than adding to the
 * stored numbers) means a drifted product corrects itself on the next review change.
 */
export async function syncProductRating(
  reviewRepo: ReviewRepository,
  productRepo: ProductRepository,
  productId: string,
) {
  const stats = await reviewRepo.ratingStats(productId);
  await productRepo.update(productId, stats);
  return stats;
}
