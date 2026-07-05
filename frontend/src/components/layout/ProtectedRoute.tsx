import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import type { Role } from "../../types/domain";

export function ProtectedRoute({ roles }: { roles: Role[] }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/admin/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={user.role === "admin" ? "/admin/dashboard" : user.role === "rider" ? "/rider/dashboard" : "/customer/dashboard"} replace />;
  return <Outlet />;
}
