import { Request, Response } from "express";
import { WishlistService } from "../services/wishlist.service.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { param } from "../utils/params.js";
import { addWishlistItemSchema } from "../validations/wishlist.validation.js";

export class WishlistController {
  constructor(private wishlistService: WishlistService) {}

  getWishlist = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const wishlist = await this.wishlistService.getWishlist(req.user.id);
    res.status(200).json({ success: true, data: wishlist });
  });

  checkProduct = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const result = await this.wishlistService.hasProduct(
      req.user.id,
      param(req, "productId"),
    );
    res.status(200).json({ success: true, data: result });
  });

  addProduct = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const validated = addWishlistItemSchema.parse({ body: req.body }).body;
    const wishlist = await this.wishlistService.addProduct(
      req.user.id,
      validated.productId,
    );
    res.status(200).json({ success: true, data: wishlist });
  });

  removeProduct = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const wishlist = await this.wishlistService.removeProduct(
      req.user.id,
      param(req, "productId"),
    );
    res.status(200).json({ success: true, data: wishlist });
  });
}
