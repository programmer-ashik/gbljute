import { Router } from "express";
import { userController } from "../container.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { authLimiter, loginAccountLimiter } from "../middlewares/rate-limit.middleware.js";
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  updateMeSchema,
  userParamsSchema,
  getUsersQuerySchema,
  updateUserSchema,
  buyerStatusSchema,
} from "../validations/user.validation.js";

const router = Router();

router.post(
  "/register",
  authLimiter,
  validate(registerSchema),
  userController.register,
);
router.post("/login", authLimiter, loginAccountLimiter, validate(loginSchema), userController.login);
router.post(
  "/refresh",
  authLimiter,
  validate(refreshTokenSchema),
  userController.refreshToken,
);
router.post("/logout", userController.logout);

router.get("/me", authMiddleware, userController.getMe);
router.patch(
  "/me",
  authMiddleware,
  validate(updateMeSchema),
  userController.updateMe,
);

router.get(
  "/",
  authMiddleware,
  authorize("admin"),
  validate(getUsersQuerySchema),
  userController.getAllUsers,
);
router.get(
  "/:id",
  authMiddleware,
  authorize("admin"),
  validate(userParamsSchema),
  userController.getUserById,
);
router.patch(
  "/:id",
  authMiddleware,
  authorize("admin"),
  validate(updateUserSchema),
  userController.updateUser,
);
router.patch(
  "/:id/buyer-status",
  authMiddleware,
  authorize("admin"),
  validate(buyerStatusSchema),
  userController.setBuyerStatus,
);
router.delete(
  "/:id",
  authMiddleware,
  authorize("admin"),
  validate(userParamsSchema),
  userController.deleteUser,
);

export default router;
