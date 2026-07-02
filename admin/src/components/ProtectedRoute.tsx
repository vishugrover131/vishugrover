import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { loading, session, adminRole } = useAuth();

  if (loading) {
    return <div className="full-page-loader">Loading...</div>;
  }

  if (!session || !adminRole) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
