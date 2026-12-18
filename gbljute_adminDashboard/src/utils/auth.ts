import type { User, UserRole } from '@/types';
import { ADMIN_ROLES } from './constants';

interface MongooseUserEnvelope {
  _id?: string;
  role?: UserRole;
  _doc?: User;
}

export const getUserRole = (user: User | MongooseUserEnvelope | null | undefined): UserRole | undefined => {
  if (!user) return undefined;
  if (user.role) return user.role;
  if ('_doc' in user && user._doc?.role) return user._doc.role;
  return undefined;
};

export const normalizeUser = (user: User | MongooseUserEnvelope): User => {
  if ('_doc' in user && user._doc) {
    return {
      ...user._doc,
      _id: user._id ?? user._doc._id,
      role: user.role ?? user._doc.role,
    };
  }
  return user as User;
};

export const hasAdminAccess = (user: User | MongooseUserEnvelope | null | undefined): boolean => {
  const role = getUserRole(user);
  if (role && (ADMIN_ROLES as readonly string[]).includes(role)) return true;
  // Vendor accounts get in only when a staff role gives them something to do.
  const permissions = (user as User | null | undefined)?.permissions;
  return role === 'vendor' && Array.isArray(permissions) && permissions.length > 0;
};
