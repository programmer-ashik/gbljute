import { CartRepository } from "../repositories/cart.repository.js";
import { ProductRepository } from "../repositories/product.repository.js";
import { UserRepository } from "../repositories/user.repository.js";
import { emailService } from "./email.service.js";
import { ApiError } from "../utils/api-error.js";
import { ICartItemVariant } from "../models/cart.model.js";
import {
  DEFAULT_BOX_PRICING,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_VOLUME_TIERS,
  enforceCustomizationMoq,
  resolveUnitPrice,
  sidesKey,
} from "../utils/pricing.js";

export class CartService {
  constructor(
    private cartRepo: CartRepository,
    private productRepo: ProductRepository,
    private userRepo: UserRepository,
  ) {}

  async getCart(userId: string) {
    const cart = await this.cartRepo.findOne({ user: userId });
    if (!cart) {
      return this.cartRepo.create({
        user: userId as never,
        items: [],
        lastActivity: new Date(),
        isAbandoned: false,
      });
    }
    return cart;
  }

  async addToCart(
    userId: string,
    productId: string,
    variant: ICartItemVariant,
    quantity: number,
  ) {
    if (quantity < 1) {
      throw new ApiError(400, "Quantity must be at least 1");
    }

    const product = await this.productRepo.findById(productId);
    if (!product || !product.isActive) {
      throw new ApiError(404, "Product not found");
    }

    const variantData = product.variants.find((item) => item.sku === variant.sku);
    if (!variantData || variantData.stock < quantity) {
      throw new ApiError(400, "Insufficient stock");
    }

    const customized = variant.customization === "branded";
    const selectedSides = customized ? variant.customizationSides ?? [] : [];
    const customization = product.customization ?? DEFAULT_CUSTOMIZATION;
    if (customized && customization.enabled && quantity < (customization.moq || 1)) {
      throw new ApiError(
        400,
        `Branded orders require a minimum of ${customization.moq} units`,
        "CUSTOMIZATION_MOQ",
      );
    }

    const priced = resolveUnitPrice({
      variantPrice: variantData.price,
      quantity: enforceCustomizationMoq(quantity, customized, customization),
      customized,
      selectedSides,
      volumeTiers: product.volumeTiers?.length ? product.volumeTiers : DEFAULT_VOLUME_TIERS,
      boxPricing: product.boxPricing ?? DEFAULT_BOX_PRICING,
      customization,
    });

    const cart = await this.getCart(userId);
    const items = [...cart.items];
    const existingIndex = items.findIndex(
      (item) =>
        String(item.product) === productId &&
        item.variant.sku === variant.sku &&
        (item.variant.customization ?? "blank") === (variant.customization ?? "blank") &&
        sidesKey(item.variant.customizationSides) === sidesKey(selectedSides),
    );

    if (existingIndex >= 0) {
      const nextQuantity = items[existingIndex].quantity + quantity;
      if (variantData.stock < nextQuantity) {
        throw new ApiError(400, "Insufficient stock");
      }
      const nextPrice = resolveUnitPrice({
        variantPrice: variantData.price,
        quantity: nextQuantity,
        customized,
        selectedSides,
        volumeTiers: product.volumeTiers?.length ? product.volumeTiers : DEFAULT_VOLUME_TIERS,
        boxPricing: product.boxPricing ?? DEFAULT_BOX_PRICING,
        customization,
      });
      items[existingIndex] = {
        ...items[existingIndex],
        quantity: nextQuantity,
        price: nextPrice.unitPrice,
        variant: {
          ...items[existingIndex].variant,
          weight: variant.weight ?? variantData.weight,
          customization: variant.customization ?? "blank",
          customizationSides: selectedSides,
        },
      };
    } else {
      items.push({
        product: productId as never,
        variant: {
          sku: variantData.sku,
          size: variantData.size,
          color: variant.color || variantData.color,
          weight: variant.weight ?? variantData.weight,
          customization: variant.customization ?? "blank",
          customizationSides: selectedSides,
        },
        quantity,
        price: priced.unitPrice,
      });
    }

    return this.cartRepo.update(String(cart._id), {
      items,
      lastActivity: new Date(),
      isAbandoned: false,
      abandonedRemindersSent: 0,
      firstAbandonedEmailAt: undefined,
      secondAbandonedEmailAt: undefined,
    });
  }

  async updateItemQuantity(userId: string, sku: string, quantity: number) {
    const cart = await this.cartRepo.findOne({ user: userId });
    if (!cart) {
      throw new ApiError(404, "Cart not found");
    }

    const item = cart.items.find((entry) => entry.variant.sku === sku);
    if (!item) {
      throw new ApiError(404, "Cart item not found");
    }

    if (quantity < 1) {
      return this.removeItem(userId, sku);
    }

    const product = await this.productRepo.findById(String(item.product));
    const variantData = product?.variants.find((entry) => entry.sku === sku);
    if (!product || !variantData || variantData.stock < quantity) {
      throw new ApiError(400, "Insufficient stock");
    }

    const items = cart.items.map((entry) => {
      if (entry.variant.sku !== sku) return entry;
      const customized = entry.variant.customization === "branded";
      const priced = resolveUnitPrice({
        variantPrice: variantData.price,
        quantity,
        customized,
        selectedSides: entry.variant.customizationSides ?? [],
        volumeTiers: product.volumeTiers?.length ? product.volumeTiers : DEFAULT_VOLUME_TIERS,
        boxPricing: product.boxPricing ?? DEFAULT_BOX_PRICING,
        customization: product.customization ?? DEFAULT_CUSTOMIZATION,
      });
      return { ...entry, quantity, price: priced.unitPrice };
    });

    return this.cartRepo.update(String(cart._id), {
      items,
      lastActivity: new Date(),
      isAbandoned: false,
      abandonedRemindersSent: 0,
    });
  }

  async removeItem(userId: string, sku: string) {
    const cart = await this.cartRepo.findOne({ user: userId });
    if (!cart) {
      throw new ApiError(404, "Cart not found");
    }

    return this.cartRepo.update(String(cart._id), {
      items: cart.items.filter((item) => item.variant.sku !== sku),
      lastActivity: new Date(),
    });
  }

  async clearCart(userId: string) {
    const cart = await this.cartRepo.findOne({ user: userId });
    if (!cart) {
      throw new ApiError(404, "Cart not found");
    }

    return this.cartRepo.update(String(cart._id), {
      items: [],
      lastActivity: new Date(),
      isAbandoned: false,
    });
  }

  async getAbandonedCarts(hours = 6) {
    return this.cartRepo.getAbandonedCartsOlderThan(hours);
  }

  async processAbandonedCarts(hours = 6) {
    const carts = await this.getAbandonedCarts(hours);

    for (const cart of carts) {
      const user = await this.userRepo.findById(String(cart.user));
      if (user?.email && user.marketingEmailsEnabled !== false) {
        await emailService.sendAbandonedCartEmail(user.email, cart, {
          reminder: 1,
          userName: user.name,
          userId: String(user._id),
          language: user.preferredLanguage ?? "en",
        });
      }
      await this.cartRepo.update(String(cart._id), {
        isAbandoned: true,
        abandonedRemindersSent: 1,
        firstAbandonedEmailAt: new Date(),
      });
    }

    return { processed: carts.length };
  }
}
