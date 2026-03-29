import { useEffect } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";

import { useAuthStore } from "../store/authStore";
import { getCurrentUser } from "../services/auth.service";
import {
  getWorkspaceHomePath,
  type BorrowBoxRole
} from "../utils/authNavigation";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: BorrowBoxRole;
  requiredRoles?: BorrowBoxRole[];
}

export function ProtectedRoute({
  children,
  requiredRole,
  requiredRoles
}: ProtectedRouteProps) {
  const { user, activeRole, isLoading, setUser, setLoading, clearUser } = useAuthStore();
  const location = useLocation();
  const allowedRoles = requiredRoles ?? (requiredRole ? [requiredRole] : undefined);

  useEffect(() => {
    const initAuth = async () => {
      if (user) {
        setLoading(false);
        return;
      }
      const fetchedUser = await getCurrentUser();
      if (fetchedUser) {
        setUser(fetchedUser);
      } else {
        clearUser();
      }
      setLoading(false);
    };
    initAuth();
  }, [user, setUser, setLoading, clearUser]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.some((role) => user.roles.includes(role))) {
    const fallbackPath = getWorkspaceHomePath(user, activeRole);

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-6">
        <h1 className="text-2xl font-bold text-gray-900">403 Forbidden</h1>
        <p className="mt-2 text-gray-600">
          You do not have permission to access this page.
        </p>
        {fallbackPath !== location.pathname && (
          <Link
            to={fallbackPath}
            className="mt-4 inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary/90"
          >
            Go to my allowed area
          </Link>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
