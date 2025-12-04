import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "@/lib/supabase";

export type UserRole = "customer" | "pm" | "admin";

interface RoleContextType {
  role: UserRole;
  setRole: (role: UserRole) => void;
  loading: boolean;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<UserRole>("customer");
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  // Update role based on user profile from database (most reliable source)
  useEffect(() => {
    const fetchUserRole = async () => {
      setLoading(true);
      
      if (!user) {
        // Reset to default role when user logs out
        console.log("[RoleContext] No user, resetting role to customer");
        setRole("customer");
        setLoading(false);
        return;
      }

      try {
        console.log("[RoleContext] Fetching role for user:", user.id);

        // Always fetch from database - it's the source of truth
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (error) {
          console.error("[RoleContext] Error fetching user role from database:", error);
          // Fallback to user metadata if database fetch fails
          if (user.user_metadata?.role) {
            console.log("[RoleContext] Falling back to user_metadata role:", user.user_metadata.role);
            setRole(user.user_metadata.role as UserRole);
          } else {
            console.log("[RoleContext] No role found anywhere, defaulting to customer");
            setRole("customer");
          }
        } else if (profile?.role) {
          console.log("[RoleContext] Successfully fetched role from database:", profile.role);
          setRole(profile.role as UserRole);
        } else {
          console.log("[RoleContext] Profile exists but has no role, defaulting to customer");
          setRole("customer");
        }
      } catch (error) {
        console.error("[RoleContext] Error in fetchUserRole:", error);
        // Final fallback
        if (user.user_metadata?.role) {
          setRole(user.user_metadata.role as UserRole);
        } else {
          setRole("customer");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUserRole();
  }, [user?.id]);

  return (
    <RoleContext.Provider value={{ role, setRole, loading }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const context = useContext(RoleContext);
  if (context === undefined) {
    throw new Error("useRole must be used within a RoleProvider");
  }
  return context;
}
