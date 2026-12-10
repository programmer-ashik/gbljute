import Stripe from "stripe";
import { Request, Response } from "express";
import { env } from "../config/env.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { CartService } from "../services/cart.service.js";
import { settingsService } from "../services/settings.service.js";
import { createPaymentIntentSchema } from "../validations/payment.validation.js";
import { convertEurTo, normalizeFxRates, type ShopCurrency } from "../utils/fx.js";

let stripeClient: Stripe | null = null;

const getStripe = () => {
  if (!env.STRIPE_SECRET_KEY) {
    return null;
  }
  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
};

export class PaymentController {
  constructor(private cartService: CartService) {}

  createIntent = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }

    const settings = await settingsService.get();
    const b2b = settings.businessMode?.b2b !== false;
    const b2c = settings.businessMode?.b2c !== false;
    const fx = normalizeFxRates(settings.fxRates);

    const requested = createPaymentIntentSchema.parse({
      body: req.body ?? {},
    }).body.currency as ShopCurrency;

    const currency: ShopCurrency = b2b && !b2c ? "USDT" : requested === "USDT" ? "EUR" : requested;

    const cart = await this.cartService.getCart(req.user.id);
    if (!cart || cart.items.length === 0) {
      throw new ApiError(400, "Cart is empty");
    }

    const subtotalEur = cart.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    const converted = convertEurTo(subtotalEur, currency, fx);
    const amountMinor = Math.max(50, Math.round(converted * 100));

    if (currency === "USDT") {
      res.status(200).json({
        success: true,
        data: {
          clientSecret: null,
          amount: amountMinor,
          amountDisplay: Number(converted.toFixed(2)),
          currency,
          walletAddress: fx.usdtWalletAddress,
          rate: fx.usdtToEur,
        },
      });
      return;
    }

    const stripe = getStripe();
    if (!stripe) {
      throw new ApiError(503, "Stripe is not configured", "STRIPE_UNAVAILABLE");
    }

    const intent = await stripe.paymentIntents.create({
      amount: amountMinor,
      currency: currency.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      metadata: {
        userId: req.user.id,
      },
    });

    res.status(200).json({
      success: true,
      data: {
        clientSecret: intent.client_secret,
        amount: amountMinor,
        currency,
      },
    });
  });
}
