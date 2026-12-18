'use client';

import { useAppSelector } from '@/store';
import { useGetAppSettingsQuery } from '@/services/api';
import type { User } from '@/types';

const STAFF_ROLES: User['role'][] = ['admin', 'super_admin', 'vendor'];

export type PriceLockReason = 'guest' | 'pending' | 'rejected';

/**
 * Mirrors the server's price lock so the site can explain why a price is missing.
 * The server decides what is sent; this hook never reveals anything by itself.
 */
export function usePriceAccess(): { canSee: boolean; reason: PriceLockReason | null; ready: boolean } {
  const user = useAppSelector((state) => state.auth.user);
  const sessionChecked = useAppSelector((state) => state.auth.sessionChecked);
  const { data } = useGetAppSettingsQuery();
  const visibility = data?.data?.pricing?.visibility ?? 'approved';

  if (visibility === 'public') return { canSee: true, reason: null, ready: true };
  if (!user) return { canSee: false, reason: 'guest', ready: sessionChecked };
  if (STAFF_ROLES.includes(user.role)) return { canSee: true, reason: null, ready: true };
  const status = user.buyerStatus ?? 'approved';
  if (status === 'approved') return { canSee: true, reason: null, ready: true };
  return { canSee: false, reason: status, ready: true };
}
