import mongoose from "mongoose";
import { PERMISSION_AREAS, PRESET_ROLES, normalizePermissions, type Permission } from "../constants/permissions.js";
import { StaffRole } from "../models/staff-role.model.js";
import { User } from "../models/user.model.js";
import { AppSettings } from "../models/settings.model.js";
import { ApiError } from "../utils/api-error.js";
import { clearStaffRoleCache, getPermissions, isSubset, type PermissionSubject } from "../utils/permissions.js";

type Actor = PermissionSubject & { id: string };

const STAFF_ROLES = ["admin", "vendor"] as const;

const escalationError = () =>
  new ApiError(403, "You can only grant permissions that you have yourself.", "PERMISSION_ESCALATION");

/**
 * Staff roles: named sets of permissions that an administrator assigns to staff accounts.
 * Nobody can create, change or hand out a role with more rights than they hold themselves.
 */
export class StaffRoleService {
  catalog() {
    return PERMISSION_AREAS;
  }

  /** Creates the starter roles once, the first time roles are opened. */
  private async ensurePresets() {
    const settings = await AppSettings.findOne().select("staffRolesSeeded").lean();
    if (settings?.staffRolesSeeded) return;
    if ((await StaffRole.estimatedDocumentCount()) === 0) {
      await StaffRole.insertMany(PRESET_ROLES, { ordered: false }).catch(() => undefined);
    }
    await AppSettings.updateOne({}, { $set: { staffRolesSeeded: true } });
  }

  async list(): Promise<Array<Record<string, unknown> & { memberCount: number }>> {
    await this.ensurePresets();
    const [roles, counts] = await Promise.all([
      StaffRole.find().sort({ name: 1 }).lean(),
      User.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $match: { staffRole: { $ne: null } } },
        { $group: { _id: "$staffRole", count: { $sum: 1 } } },
      ]),
    ]);
    const byRole = new Map(counts.map((row) => [String(row._id), row.count]));
    return roles.map((role) => ({
      _id: String(role._id),
      name: role.name,
      description: role.description ?? "",
      permissions: normalizePermissions(role.permissions ?? []),
      updatedAt: role.updatedAt,
      memberCount: byRole.get(String(role._id)) ?? 0,
    }));
  }

  private async assertGrantable(actor: Actor, permissions: Permission[]) {
    if (!isSubset(permissions, await getPermissions(actor))) throw escalationError();
  }

  async create(actor: Actor, body: { name: string; description?: string; permissions: string[] }) {
    const permissions = normalizePermissions(body.permissions);
    await this.assertGrantable(actor, permissions);
    try {
      return await StaffRole.create({ ...body, permissions, createdBy: actor.id, updatedBy: actor.id });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new ApiError(409, "A role with this name already exists", "ROLE_EXISTS");
      throw error;
    }
  }

  async update(actor: Actor, id: string, body: { name?: string; description?: string; permissions?: string[] }) {
    const role = await StaffRole.findById(id);
    if (!role) throw new ApiError(404, "Role not found");
    const actorPermissions = await getPermissions(actor);
    // Changing a role also changes what its members can do: only for roles within your own rights.
    if (!isSubset(role.permissions, actorPermissions)) throw escalationError();
    if (body.permissions) {
      const permissions = normalizePermissions(body.permissions);
      if (!isSubset(permissions, actorPermissions)) throw escalationError();
      role.permissions = permissions;
    }
    if (body.name !== undefined) role.name = body.name;
    if (body.description !== undefined) role.description = body.description;
    role.updatedBy = new mongoose.Types.ObjectId(actor.id);
    try {
      await role.save();
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new ApiError(409, "A role with this name already exists", "ROLE_EXISTS");
      throw error;
    }
    clearStaffRoleCache();
    return role;
  }

  async remove(actor: Actor, id: string) {
    const role = await StaffRole.findById(id);
    if (!role) throw new ApiError(404, "Role not found");
    if (!isSubset(role.permissions, await getPermissions(actor))) throw escalationError();
    const members = await User.countDocuments({ staffRole: role._id });
    if (members > 0) {
      throw new ApiError(409, `${members} staff member(s) still have this role. Give them another role first.`, "ROLE_IN_USE");
    }
    await role.deleteOne();
    clearStaffRoleCache();
    return { deleted: true };
  }

  /** For inviting staff: the role must exist and hold no more than the inviter's rights. */
  async assertAssignable(actor: Actor, staffRoleId: string) {
    const role = await StaffRole.findById(staffRoleId).select("name permissions").lean();
    if (!role) throw new ApiError(404, "Role not found");
    if (!isSubset(normalizePermissions(role.permissions), await getPermissions(actor))) throw escalationError();
    return role.name;
  }

  /** Gives a staff account a role, or (null) takes it away. */
  async assign(actor: Actor, userId: string, staffRoleId: string | null) {
    if (userId === actor.id) {
      throw new ApiError(403, "You cannot change your own role. Ask another administrator.", "SELF_MANAGEMENT_FORBIDDEN");
    }
    const target = await User.findById(userId).select("role staffRole");
    if (!target) throw new ApiError(404, "User not found");
    if (!(STAFF_ROLES as readonly string[]).includes(target.role)) {
      throw new ApiError(400, "Roles are for staff accounts (admin or vendor). Change the account type first.", "NOT_STAFF");
    }
    const actorPermissions = await getPermissions(actor);
    const current = await getPermissions({ role: target.role, staffRoleId: target.staffRole ? String(target.staffRole) : null });
    if (!isSubset(current, actorPermissions)) {
      throw new ApiError(403, "This person has rights you do not have. Ask a super admin.", "PERMISSION_ESCALATION");
    }
    if (staffRoleId === null && target.role === "admin" && actor.role !== "super_admin") {
      // An admin without a role has full access: only a super admin may grant that.
      throw new ApiError(403, "Only a super admin can give an admin full access.", "PERMISSION_ESCALATION");
    }
    if (staffRoleId) {
      const role = await StaffRole.findById(staffRoleId).select("permissions").lean();
      if (!role) throw new ApiError(404, "Role not found");
      if (!isSubset(normalizePermissions(role.permissions), actorPermissions)) throw escalationError();
    }
    target.staffRole = staffRoleId ? new mongoose.Types.ObjectId(staffRoleId) : null;
    await target.save();
    return User.findById(userId).populate("staffRole", "name").lean();
  }
}

export const staffRoleService = new StaffRoleService();
