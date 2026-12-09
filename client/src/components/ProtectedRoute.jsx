import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LoadingSpinner from "./LoadingSpinner";

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner label="Verifying session..." />;
  }

  if (!isAuthenticated || !user) {
    const loginPath = location.pathname.startsWith("/admin")
      ? "/admin/login"
      : location.pathname.startsWith("/patient")
      ? "/patient/login"
      : "/login";
    return (
      <Navigate
        to={`${loginPath}?next=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}
