import { NavLink, useLocation } from "react-router-dom";
import {
  Home,
  ShoppingCart,
  Package,
  Factory,
  FileText,
  Users,
  Settings,
  BarChart3,
  Bell,
  UserCircle,
  Box,
  ClipboardList,
  PackageOpen,
  PackageCheck,
  Beaker,
  DollarSign,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useRole } from "@/contexts/RoleContext";

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const { role } = useRole();

  const customerItems = [
    { title: "My Orders", url: "/orders", icon: ShoppingCart },
    { title: "Ingredients Cost(Reference)", url: "/ingredients-cost", icon: DollarSign },
    { title: "Notifications", url: "/notifications", icon: Bell },
    { title: "My Profile", url: "/profile", icon: UserCircle },
  ];

  const pmItems = [
    { title: "Orders", url: "/pm-orders", icon: ShoppingCart },
    { title: "Inventory", url: "/inventory", icon: Package },
    // { title: "SOPs", url: "/sops", icon: FileText },
    { title: "Products", url: "/products", icon: Beaker },
    // { title: "Production", url: "/production", icon: Factory },
    // { title: "Client Portal", url: "/client-portal-orders", icon: ClipboardList },
    // { title: "Processing In", url: "/processing-in", icon: PackageOpen },
    // { title: "Processing Out", url: "/processing-out", icon: PackageCheck },
    { title: "Notifications", url: "/notifications", icon: Bell },
    { title: "My Profile", url: "/profile", icon: UserCircle },
  ];

  const adminItems = [
    { title: "Dashboard", url: "/admin-dashboard", icon: Home },
    { title: "Users", url: "/users", icon: Users },
    { title: "Orders", url: "/pm-orders", icon: ShoppingCart },
    { title: "Inventory", url: "/inventory", icon: Package },
    // { title: "SOPs", url: "/sops", icon: FileText },
    { title: "Products", url: "/products", icon: Beaker },
    // { title: "Analytics", url: "/analytics", icon: BarChart3 },
    // { title: "Production", url: "/production", icon: Factory },
    // { title: "Client Portal", url: "/client-portal-orders", icon: ClipboardList },
    // { title: "Processing In", url: "/processing-in", icon: PackageOpen },
    // { title: "Processing Out", url: "/processing-out", icon: PackageCheck },
    // { title: "Settings", url: "/settings", icon: Settings },
    { title: "Notifications", url: "/notifications", icon: Bell },
    { title: "My Profile", url: "/profile", icon: UserCircle },
  ];

  const items = role === "customer" ? customerItems : role === "pm" ? pmItems : adminItems;

  const getNavCls = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? "bg-sidebar-accent text-sidebar-primary font-medium"
      : "hover:bg-sidebar-accent/50";

  return (
    <Sidebar className={state === "collapsed" ? "w-14" : "w-64"} collapsible="icon">
      <SidebarContent className="pt-16">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink to={item.url} end className={getNavCls}>
                      <item.icon className="h-4 w-4" />
                      {state !== "collapsed" && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
