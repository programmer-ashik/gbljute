import { useEffect, type ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '@/store';
import { updateUser, logout } from '@/store';
import { useGetMeQuery } from '@/services/api';
import { hasAdminAccess, normalizeUser } from '@/utils';

export function AuthInitializer({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const shouldFetchMe = isAuthenticated && !user;

  const { data, error, isSuccess } = useGetMeQuery(undefined, {
    skip: !shouldFetchMe,
  });

  useEffect(() => {
    if (isSuccess && data?.data) {
      const user = normalizeUser(data.data);
      if (!hasAdminAccess(user)) {
        dispatch(logout());
        return;
      }
      dispatch(updateUser(user));
    }
  }, [isSuccess, data, dispatch]);

  useEffect(() => {
    if (error) {
      dispatch(logout());
    }
  }, [error, dispatch]);

  return children;
}
