import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/store';
import { hasAdminAccess } from '@/utils';

export function ProtectedRoute() {
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user && !hasAdminAccess(user)) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
