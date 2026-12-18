import { useEffect, type ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '@/store';
import { logout, sessionCheckFinished, tokenRefreshed, updateUser } from '@/store';
import { useGetMeQuery } from '@/services/api';
import { refreshSession } from '@/services/session';
import { Spinner } from '@/components/ui/Spinner';
import { hasAdminAccess, normalizeUser } from '@/utils';

/**
 * Restores the session on page load. The access token lives in memory only, so after a
 * reload the app asks the server for a new one using the httpOnly refresh cookie, then
 * loads the signed-in user and checks that the account has admin access.
 */
export function AuthInitializer({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const { isAuthenticated, user, sessionChecked } = useAppSelector((state) => state.auth);
  const shouldFetchMe = isAuthenticated && !user;

  useEffect(() => {
    if (sessionChecked) return;
    let cancelled = false;
    void refreshSession().then((token) => {
      if (cancelled) return;
      if (token) dispatch(tokenRefreshed(token));
      dispatch(sessionCheckFinished());
    });
    return () => {
      cancelled = true;
    };
  }, [sessionChecked, dispatch]);

  const { data, error, isSuccess } = useGetMeQuery(undefined, {
    skip: !shouldFetchMe,
  });

  useEffect(() => {
    if (isSuccess && data?.data) {
      const nextUser = normalizeUser(data.data);
      if (!hasAdminAccess(nextUser)) {
        dispatch(logout());
        return;
      }
      dispatch(updateUser(nextUser));
    }
  }, [isSuccess, data, dispatch]);

  useEffect(() => {
    if (error) {
      dispatch(logout());
    }
  }, [error, dispatch]);

  if (!sessionChecked || shouldFetchMe) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-muted text-secondary-text">
        <Spinner size={22} label="Restoring your session…" />
      </div>
    );
  }

  return children;
}
