import { ALL_PERMISSIONS, normalizePermissions, type Permission } from "../constants/permissions.js";
import { StaffRole } from "../models/staff-role.model.js";
import type { UserRole } from "../models/user.model.js";

export type PermissionSubject = { role: UserRole; staffRoleId?: string | null };

const ROLE_CACHE_MS = 15_000;
const roleCache = new Map<string, { permissions: Permission[]; at: number }>();

/** Call after a role changes or is deleted. */
export const clearStaffRoleCache = () => roleCache.clear();

const rolePermissions = async (roleId: string): Promise<Permission[]> => {
  const cached = roleCache.get(roleId);
  if (cached && Date.now() - cached.at < ROLE_CACHE_MS) return cached.permissions;
  const role = await StaffRole.findById(roleId).select("permissions").lean();
  // A deleted role grants nothing (fail closed).
  const permissions = role ? normalizePermissions(role.permissions ?? []) : [];
  roleCache.set(roleId, { permissions, at: Date.now() });
  return permissions;
};

/**
 * What a user may do in the admin area:
 * - super admin: everything;
 * - admin or vendor with a staff role: that role's permissions;
 * - admin without a role (accounts from before roles existed): everything, as before;
 * - vendor without a role, and customers: nothing.
 */
export async function getPermissions(subject: PermissionSubject | undefined): Promise<Permission[]> {
  if (!subject) return [];
  if (subject.role === "super_admin") return [...ALL_PERMISSIONS];
  if (subject.role === "customer") return [];
  if (subject.staffRoleId) return rolePermissions(subject.staffRoleId);
  return subject.role === "admin" ? [...ALL_PERMISSIONS] : [];
}

export async function hasPermission(subject: PermissionSubject | undefined, ...anyOf: Permission[]) {
  const granted = await getPermissions(subject);
  return anyOf.some((permission) => granted.includes(permission));
}

/** True when every permission in `wanted` is also held by the actor (no privilege escalation). */
export const isSubset = (wanted: readonly Permission[], held: readonly Permission[]) =>
  wanted.every((permission) => held.includes(permission));
