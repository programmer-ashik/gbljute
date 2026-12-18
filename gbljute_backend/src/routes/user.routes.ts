import { requirePermission } from "../middlewares/permission.middleware.js";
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
  inviteStaffSchema,
  acceptInviteSchema,
  inviteTokenQuerySchema,
  twoFactorLoginSchema,
  twoFactorCodeSchema,
  twoFactorDisableSchema,
} from "../validations/user.validation.js";
import { assignStaffRoleSchema } from "../validations/staff-role.validation.js";
import { staffRoleController } from "../controllers/staff-role.controller.js";
import { writeLimiter } from "../middlewares/rate-limit.middleware.js";

const router = Router();

router.post(
  "/register",
  authLimiter,
  validate(registerSchema),
  userController.register,
);
router.post("/login", authLimiter, loginAccountLimiter, validate(loginSchema), userController.login);
// Staff invitations: public pages to read and accept an invitation link.
router.get("/invite", authLimiter, validate(inviteTokenQuerySchema), userController.inviteInfo);
router.post("/accept-invite", authLimiter, validate(acceptInviteSchema), userController.acceptInvite);
router.post("/login/2fa", authLimiter, validate(twoFactorLoginSchema), userController.loginTwoFactor);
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

// Two-factor sign-in for staff accounts (the service refuses customer accounts).
router.get("/me/2fa", authMiddleware, userController.twoFactorStatus);
router.post("/me/2fa/setup", authLimiter, authMiddleware, userController.twoFactorSetup);
router.post("/me/2fa/enable", authLimiter, authMiddleware, validate(twoFactorCodeSchema), userController.twoFactorEnable);
router.post("/me/2fa/disable", authLimiter, authMiddleware, validate(twoFactorDisableSchema), userController.twoFactorDisable);
router.post("/me/2fa/recovery-codes", authLimiter, authMiddleware, validate(twoFactorCodeSchema), userController.twoFactorRecoveryCodes);

router.get(
  "/",
  authMiddleware,
  requirePermission("customers:view", "staff:view"),
  validate(getUsersQuerySchema),
  userController.getAllUsers,
);
router.get(
  "/:id",
  authMiddleware,
  requirePermission("customers:view", "staff:view"),
  validate(userParamsSchema),
  userController.getUserById,
);
router.patch(
  "/:id",
  authMiddleware,
  requirePermission("customers:edit", "staff:edit"),
  validate(updateUserSchema),
  userController.updateUser,
);
router.patch(
  "/:id/buyer-status",
  authMiddleware,
  requirePermission("customers:edit"),
  validate(buyerStatusSchema),
  userController.setBuyerStatus,
);
router.post(
  "/staff",
  writeLimiter,
  authMiddleware,
  requirePermission("staff:edit"),
  validate(inviteStaffSchema),
  userController.inviteStaff,
);
router.post(
  "/:id/invite",
  writeLimiter,
  authMiddleware,
  requirePermission("staff:edit"),
  validate(userParamsSchema),
  userController.resendInvite,
);
router.patch(
  "/:id/staff-role",
  writeLimiter,
  authMiddleware,
  requirePermission("staff:edit"),
  validate(assignStaffRoleSchema),
  staffRoleController.assign,
);
router.delete(
  "/:id/2fa",
  authMiddleware,
  authorize("super_admin"),
  validate(userParamsSchema),
  userController.resetTwoFactor,
);
router.delete(
  "/:id",
  authMiddleware,
  requirePermission("customers:edit", "staff:edit"),
  validate(userParamsSchema),
  userController.deleteUser,
);

export default router;
