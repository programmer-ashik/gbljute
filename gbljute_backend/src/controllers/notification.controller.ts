import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { UserRepository } from "../repositories/user.repository.js";
import { User } from "../models/user.model.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { env } from "../config/env.js";

const userRepo = new UserRepository(User);

export const unsubscribeFromEmails = asyncHandler(
  async (req: Request, res: Response) => {
    const token = String(req.query.token ?? "");
    if (!token) {
      throw new ApiError(400, "Unsubscribe token is required");
    }

    try {
      const payload = jwt.verify(token, env.JWT_SECRET) as {
        sub: string;
        purpose?: string;
      };

      if (payload.purpose !== "email-unsubscribe") {
        throw new ApiError(400, "Invalid unsubscribe token");
      }

      const user = await userRepo.update(payload.sub, {
        marketingEmailsEnabled: false,
      });
      if (!user) {
        throw new ApiError(404, "User not found");
      }

      res.status(200).json({
        success: true,
        data: { unsubscribed: true },
        message: "You have been unsubscribed from cart reminder emails.",
      });
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(400, "Invalid or expired unsubscribe token");
    }
  },
);
