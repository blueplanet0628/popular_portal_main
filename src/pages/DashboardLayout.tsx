import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Header } from "@/components/Header";
import { PlaceOrderSheet } from "@/components/PlaceOrderSheet";
import { Outlet } from "react-router-dom";

export default function DashboardLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <PlaceOrderSheet />
      <SidebarProvider>
        <div className="flex min-h-[calc(100vh-4rem)] w-full">
          <AppSidebar />
          <main className="flex-1 p-1.5 sm:p-6 md:p-8">
            <SidebarTrigger className="mb-4 md:hidden" />
            <Outlet />
          </main>
        </div>
      </SidebarProvider>
    </div>
  );
}
