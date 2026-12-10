import mongoose from "mongoose";
import { ProductRepository } from "../repositories/product.repository.js";
import { StockHistoryRepository } from "../repositories/stock-history.repository.js";
import { ApiError } from "../utils/api-error.js";
import { StockHistoryType } from "../models/stock-history.model.js";

export class StockService {
  constructor(
    private productRepo: ProductRepository,
    private stockHistoryRepo: StockHistoryRepository,
  ) {}

  async getHistory(productId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.stockHistoryRepo.findAll(
        { product: productId },
        { skip, limit, sort: { createdAt: -1 } },
      ),
      this.stockHistoryRepo.count({ product: productId }),
    ]);
    return { data, total, page, limit };
  }

  async adjustStock(data: {
    productId: string;
    sku: string;
    quantity: number;
    type: StockHistoryType;
    reason?: string;
    performedBy?: string;
  }) {
    if (data.quantity === 0) {
      throw new ApiError(400, "Quantity cannot be zero");
    }

    const product = await this.productRepo.findById(data.productId);
    if (!product) {
      throw new ApiError(404, "Product not found");
    }

    const variant = product.variants.find((item) => item.sku === data.sku);
    if (!variant) {
      throw new ApiError(404, "Variant SKU not found");
    }

    const signedDelta =
      data.type === "adjustment"
        ? data.quantity
        : data.type === "in" || data.type === "return"
          ? Math.abs(data.quantity)
          : -Math.abs(data.quantity);

    const newStock = variant.stock + signedDelta;

    if (newStock < 0) {
      throw new ApiError(400, "Insufficient stock");
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const updated = await this.productRepo.updateStock(
        data.productId,
        data.sku,
        signedDelta,
        session,
      );

      if (!updated) {
        throw new ApiError(400, "Failed to update stock");
      }

      const history = await this.stockHistoryRepo.create(
        {
          product: data.productId as never,
          sku: data.sku,
          type: data.type,
          previousStock: variant.stock,
          newStock,
          quantity: Math.abs(signedDelta),
          reason: data.reason,
          performedBy: data.performedBy as never,
        },
        session,
      );

      await session.commitTransaction();
      return { product: updated, history };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }
}
