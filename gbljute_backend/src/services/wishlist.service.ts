import { WishlistRepository } from "../repositories/wishlist.repository.js";
import { ProductRepository } from "../repositories/product.repository.js";
import { ApiError } from "../utils/api-error.js";

export class WishlistService {
  constructor(
    private wishlistRepo: WishlistRepository,
    private productRepo: ProductRepository,
  ) {}

  async getWishlist(userId: string) {
    const wishlist = await this.wishlistRepo.findOne({ user: userId });
    if (!wishlist) {
      return this.wishlistRepo.create({
        user: userId as never,
        products: [],
      });
    }
    return wishlist;
  }

  async addProduct(userId: string, productId: string) {
    const product = await this.productRepo.findById(productId);
    if (!product) {
      throw new ApiError(404, "Product not found");
    }

    const wishlist = await this.getWishlist(userId);
    const exists = wishlist.products.some((id) => String(id) === productId);
    if (exists) {
      return wishlist;
    }

    return this.wishlistRepo.update(String(wishlist._id), {
      $addToSet: { products: productId },
    });
  }

  async hasProduct(userId: string, productId: string) {
    const wishlist = await this.wishlistRepo.findOne({ user: userId });
    const inWishlist = Boolean(
      wishlist?.products.some((id) => String(id) === productId),
    );
    return { inWishlist };
  }

  async removeProduct(userId: string, productId: string) {
    const wishlist = await this.wishlistRepo.findOne({ user: userId });
    if (!wishlist) {
      throw new ApiError(404, "Wishlist not found");
    }

    return this.wishlistRepo.update(String(wishlist._id), {
      $pull: { products: productId },
    });
  }
}
