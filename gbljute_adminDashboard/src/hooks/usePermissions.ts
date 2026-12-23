import { useMemo } from 'react';
import { useAppSelector } from '@/store';
import type { Permission, PermissionArea, User } from '@/types';

const AREAS: PermissionArea[] = ['dashboard', 'products', 'orders', 'quotations', 'suppliers', 'customers', 'reviews', 'content', 'settings', 'staff'];
const ALL: Permission[] = AREAS.flatMap((area) =>
  area === 'dashboard' ? [`${area}:view` as Permission] : [`${area}:view` as Permission, `${area}:edit` as Permission],
);

/**
 * What the signed-in account may do. The server sends the list with sign-in and /users/me
 * and enforces it on every request; the panel uses it to show only what is usable.
 */
export function permissionsOf(user: User | null | undefined): Permission[] {
  if (!user) return [];
  if (user.role === 'super_admin') return ALL;
  if (Array.isArray(user.permissions)) return user.permissions;
  // Older session without the list: admins without a role still have full access.
  return user.role === 'admin' && !user.staffRole ? ALL : [];
}

export function usePermissions() {
  const user = useAppSelector((state) => state.auth.user);
  return useMemo(() => {
    const list = permissionsOf(user);
    const set = new Set(list);
    return {
      list,
      can: (area: PermissionArea, level: 'view' | 'edit' = 'view') => set.has(`${area}:${level}` as Permission),
      canEdit: (area: PermissionArea) => set.has(`${area}:edit` as Permission),
    };
  }, [user]);
}
