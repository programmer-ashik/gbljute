import { User, type UserRole } from "../models/user.model.js";
import { ApiError } from "./api-error.js";

/** What an admin is about to do to another account. */
export type UserChange =
  | { kind: "delete" }
  | { kind: "update"; role?: UserRole; isActive?: boolean };

/**
 * Server-side rules for managing staff and customer accounts. The admin panel hides
 * these actions too, but the server must refuse them on its own:
 * - nobody can delete, deactivate or change the role of their own account;
 * - only a super admin can grant the super admin role or change a super admin's account;
 * - the last active super admin can never be removed, deactivated or demoted.
 */
export async function assertCanManageUser(
  actor: { id: string; role: UserRole } | undefined,
  targetId: string,
  change: UserChange,
): Promise<void> {
  if (!actor) throw new ApiError(401, "Unauthorized", "UNAUTHORIZED");

  const target = await User.findById(targetId).select("role isActive").lean();
  if (!target) throw new ApiError(404, "User not found");

  const isSelf = String(target._id) === actor.id;
  const removesAccess =
    change.kind === "delete" ||
    change.isActive === false ||
    (change.role !== undefined && change.role !== target.role);

  if (isSelf && removesAccess) {
    throw new ApiError(
      403,
      "You cannot delete, deactivate or change the role of your own account. Ask another administrator.",
      "SELF_MANAGEMENT_FORBIDDEN",
    );
  }

  const actorIsSuper = actor.role === "super_admin";
  if (!actorIsSuper && target.role === "super_admin") {
    throw new ApiError(403, "Only a super admin can change a super admin's account.", "FORBIDDEN");
  }
  if (!actorIsSuper && change.kind === "update" && change.role === "super_admin") {
    throw new ApiError(403, "Only a super admin can grant the super admin role.", "FORBIDDEN");
  }

  const removesSuperAdmin =
    target.role === "super_admin" &&
    target.isActive !== false &&
    (change.kind === "delete" ||
      change.isActive === false ||
      (change.role !== undefined && change.role !== "super_admin"));

  if (removesSuperAdmin) {
    const activeSuperAdmins = await User.countDocuments({ role: "super_admin", isActive: { $ne: false } });
    if (activeSuperAdmins <= 1) {
      throw new ApiError(
        409,
        "This is the last active super admin. Make another account super admin first.",
        "LAST_SUPER_ADMIN",
      );
    }
  }
}
