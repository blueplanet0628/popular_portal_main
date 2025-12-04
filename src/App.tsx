import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { RoleProvider } from "@/contexts/RoleContext";
import { PlaceOrderProvider } from "@/contexts/PlaceOrderContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import RoleBasedDashboard from "@/components/RoleBasedDashboard";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import DashboardLayout from "./pages/DashboardLayout";
import AdminDashboard from "./pages/AdminDashboard";
import ClientOrders from "./pages/ClientOrders";
import Notifications from "./pages/Notifications";
import Production from "./pages/Production";
import Inventory from "./pages/Inventory";
import SOPs from "./pages/SOPs";
import Products from "./pages/Products";
import Users from "./pages/Users";
import Profile from "./pages/Profile";
import ClientPortalOrders from "./pages/ClientPortalOrders";
import ProcessingIn from "./pages/ProcessingIn";
import ProcessingOut from "./pages/ProcessingOut";
import OrderManagement from "./pages/OrderManagement";
import IngredientsCost from "./pages/IngredientsCost";
import NotFound from "./pages/NotFound";
import QuickBooksCallback from "./pages/QuickBooksCallback";
import DebugQB from "./pages/DebugQB";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      refetchOnReconnect: false,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <RoleProvider>
        <PlaceOrderProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/callback" element={<QuickBooksCallback />} />
              <Route path="/debug-qb" element={<DebugQB />} />
              <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
                <Route path="/dashboard" element={<RoleBasedDashboard />} />
                <Route path="/orders" element={<ClientOrders />} />
                <Route path="/place-order" element={<ClientOrders />} />
                <Route path="/ingredients-cost" element={<IngredientsCost />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/production" element={<Production />} />
                <Route path="/inventory" element={<Inventory />} />
                <Route path="/sops" element={<SOPs />} />
                <Route path="/products" element={<Products />} />
                <Route path="/pm-orders" element={<OrderManagement />} />
                <Route path="/admin-dashboard" element={<AdminDashboard />} />
                <Route path="/users" element={<Users />} />
                <Route path="/client-portal-orders" element={<ClientPortalOrders />} />
                <Route path="/processing-in" element={<ProcessingIn />} />
                <Route path="/processing-out" element={<ProcessingOut />} />
                <Route path="/profile" element={<Profile />} />
              </Route>
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
            </BrowserRouter>
          </TooltipProvider>
        </PlaceOrderProvider>
      </RoleProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
