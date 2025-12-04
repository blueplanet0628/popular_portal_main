import { Navigate } from "react-router-dom";
import { useRole } from "@/contexts/RoleContext";
import { Loader2 } from "lucide-react";

interface RoleContextType {
  role: string;
  setRole: (role: string) => void;
  loading?: boolean;
}

export default function RoleBasedDashboard() {
  const context = useRole() as any;
  const { role, loading } = context;

  console.log("[RoleBasedDashboard] Rendering with role:", role, "loading:", loading);

  // Always check loading FIRST to avoid premature redirects
  if (loading) {
    console.log("[RoleBasedDashboard] Still loading role...");
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Now redirect based on role after loading is complete
  console.log("[RoleBasedDashboard] Role is now loaded, redirecting based on role:", role);
  
  if (role === "pm") {
    console.log("[RoleBasedDashboard] Redirecting to pm-orders");
    return <Navigate to="/pm-orders" replace />;
  }
  
  if (role === "admin") {
    console.log("[RoleBasedDashboard] Redirecting to users");
    return <Navigate to="/users" replace />;
  }

  if (role === "customer") {
    console.log("[RoleBasedDashboard] Redirecting to orders");
    return <Navigate to="/orders" replace />;
  }

  // Should not reach here
  console.warn("[RoleBasedDashboard] Unknown role:", role);
  return (
    <div className="flex items-center justify-center min-h-screen">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}