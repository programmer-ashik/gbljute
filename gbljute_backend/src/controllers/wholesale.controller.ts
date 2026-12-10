import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { emailService } from "../services/email.service.js";
import { wholesaleInquirySchema } from "../validations/wholesale.validation.js";

export class WholesaleController {
  createInquiry = asyncHandler(async (req: Request, res: Response) => {
    const inquiry = wholesaleInquirySchema.parse({ body: req.body }).body;
    await emailService.sendWholesaleInquiry(inquiry);
    res.status(201).json({
      success: true,
      message: "Wholesale inquiry received",
    });
  });
}

export const wholesaleController = new WholesaleController();
