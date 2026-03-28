import { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { useAuthStore } from "../store/authStore";
import { getCurrentUser } from "../services/auth.service";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: string;
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { user, isLoading, setUser, setLoading, clearUser } = useAuthStore();
  const location = useLocation();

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

  if (requiredRole && !user.roles.includes(requiredRole)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-6">
        <h1 className="text-2xl font-bold text-gray-900">403 Forbidden</h1>
        <p className="mt-2 text-gray-600">
          You do not have permission to access this page.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
