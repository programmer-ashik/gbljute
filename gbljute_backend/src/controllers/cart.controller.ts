import { Request, Response } from "express";
import { CartService } from "../services/cart.service.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { param } from "../utils/params.js";
import {
  addCartItemSchema,
  updateCartItemSchema,
} from "../validations/cart.validation.js";

export class CartController {
  constructor(private cartService: CartService) {}

  getCart = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const cart = await this.cartService.getCart(req.user.id);
    res.status(200).json({ success: true, data: cart });
  });

  addItem = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const validated = addCartItemSchema.parse({ body: req.body }).body;
    const cart = await this.cartService.addToCart(
      req.user.id,
      validated.productId,
      validated.variant,
      validated.quantity,
    );
    res.status(200).json({ success: true, data: cart });
  });

  updateItem = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const validated = updateCartItemSchema.parse({
      params: req.params,
      body: req.body,
    }).body;
    const cart = await this.cartService.updateItemQuantity(
      req.user.id,
      param(req, "sku"),
      validated.quantity,
    );
    res.status(200).json({ success: true, data: cart });
  });

  removeItem = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const cart = await this.cartService.removeItem(req.user.id, param(req, "sku"));
    res.status(200).json({ success: true, data: cart });
  });

  clearCart = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }
    const cart = await this.cartService.clearCart(req.user.id);
    res.status(200).json({ success: true, data: cart });
  });
}
