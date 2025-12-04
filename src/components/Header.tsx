import { Button } from "@/components/ui/button";
import { useRole, UserRole } from "@/contexts/RoleContext";
import { useAuth } from "@/contexts/AuthContext";
import { UserCircle, Settings, Sparkles, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import logo from "@/assets/logo.png";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function Header() {
  const { role } = useRole();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const roleConfig: Record<UserRole, { label: string; icon: any }> = {
    customer: { label: "Customer", icon: UserCircle },
    pm: { label: "Production Manager", icon: Settings },
    admin: { label: "Admin", icon: Sparkles },
  };

  const goToHome = () => {
    navigate("/");
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  const CurrentIcon = roleConfig[role].icon;
  const userInitials = user?.email?.substring(0, 2).toUpperCase() || "U";

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-3 cursor-pointer" onClick={goToHome}>
          <img src={logo} alt="PurOlea Logo" className="h-10 w-auto" />
          <div>
            <h1 className="text-lg font-semibold">PurOlea Portal</h1>
            <p className="text-xs text-muted-foreground">Cosmetic Production Management</p>
          </div>
        </div>
        
        {user && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-2 rounded-md border bg-muted/50">
              <CurrentIcon className="h-4 w-4" />
              <span className="text-sm font-medium">{roleConfig[role].label}</span>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                  <Avatar>
                    <AvatarFallback>{userInitials}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">My Account</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {user.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    </header>
  );
}
