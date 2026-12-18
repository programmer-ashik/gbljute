import { User, type UserRole } from "../models/user.model.js";
import { ApiError } from "./api-error.js";
import { getPermissions, isSubset } from "./permissions.js";

/** What an admin is about to do to another account. */
export type UserChange =
  | { kind: "delete" }
  | { kind: "update"; role?: UserRole; isActive?: boolean };

/**
 * Server-side rules for managing staff and customer accounts. The admin panel hides
 * these actions too, but the server must refuse them on its own:
 * - nobody can delete, deactivate or change the role of their own account;
 * - only a super admin can grant the super admin role or change a super admin's account;
 * - the last active super admin can never be removed, deactivated or demoted;
 * - staff accounts (and making someone staff) need the "Staff & roles: edit" permission,
 *   and nobody can act on an account that has rights they do not have themselves.
 */
export async function assertCanManageUser(
  actor: { id: string; role: UserRole; staffRoleId?: string | null } | undefined,
  targetId: string,
  change: UserChange,
): Promise<void> {
  if (!actor) throw new ApiError(401, "Unauthorized", "UNAUTHORIZED");

  const target = await User.findById(targetId).select("role isActive staffRole").lean();
  if (!target) throw new ApiError(404, "User not found");

  const touchesStaff =
    target.role !== "customer" || (change.kind === "update" && change.role !== undefined && change.role !== "customer");
  if (touchesStaff && actor.role !== "super_admin") {
    const actorPermissions = await getPermissions(actor);
    if (!actorPermissions.includes("staff:edit")) {
      throw new ApiError(403, "Managing staff accounts needs the Staff & roles permission.", "PERMISSION_DENIED");
    }
    const targetPermissions = await getPermissions({
      role: target.role,
      staffRoleId: target.staffRole ? String(target.staffRole) : null,
    });
    if (!isSubset(targetPermissions, actorPermissions)) {
      throw new ApiError(403, "This person has rights you do not have. Ask a super admin.", "PERMISSION_ESCALATION");
    }
    // A new admin without a role would get full access: only a super admin may do that.
    if (change.kind === "update" && change.role === "admin" && target.role !== "admin") {
      throw new ApiError(403, "Only a super admin can make someone an admin. Give them a staff role instead.", "PERMISSION_ESCALATION");
    }
  }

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
