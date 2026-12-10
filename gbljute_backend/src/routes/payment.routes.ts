import { Router } from "express";
import { paymentController } from "../container.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createPaymentIntentSchema } from "../validations/payment.validation.js";

const router = Router();

router.post(
  "/intent",
  authMiddleware,
  validate(createPaymentIntentSchema),
  paymentController.createIntent,
);

export default router;
