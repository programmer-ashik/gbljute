import { Router } from "express";
import { wholesaleController } from "../controllers/wholesale.controller.js";
import { validate } from "../middlewares/validate.middleware.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";
import { wholesaleInquirySchema } from "../validations/wholesale.validation.js";

const router = Router();

router.post(
  "/inquiries",
  writeLimiter,
  validate(wholesaleInquirySchema),
  wholesaleController.createInquiry,
);

export default router;
