import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { useNavigate } from "react-router-dom";
import { useEffect, useState, useMemo } from "react";
import {
  Users,
  DollarSign,
  TrendingUp,
  Package,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { useSupabase } from "@/hooks/useSupabase";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { supabase } = useSupabase();
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 5;
  const [dashboardData, setDashboardData] = useState({
    totalUsers: 0,
    missingMMR: 0,
    missingInventory: 0,
    orderPipeline: {
      preproduction: 0,
      production: 0,
      qc: 0,
      packing: 0,
      totalOrders: 0,
    },
    orders: [] as { status: string; created_at: string }[],
    detailedOrders: [] as { id: string; order_code: string | null; status: string; created_at: string; customer_id: string; product_id: string; missing_components?: unknown[] }[],
  });

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Total Users - count from profiles table
        const { count: totalUsersCount } = await supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true });

        // Missing MMR - orders where product has no mmr_url
        const { count: missingMMRCount } = await supabase
          .from('orders')
          .select('products!inner(mmr_url)', { count: 'exact', head: true })
          .is('products.mmr_url', null);

        // Order Pipeline counts and full orders data for chart
        const { data: orders } = await supabase
          .from('orders')
          .select('status, created_at');

        // Detailed orders for the third section
        const { data: detailedOrders } = await supabase
          .from('orders')
          .select('id, order_code, status, created_at, customer_id, product_id, missing_components')
          .order('created_at', { ascending: false })
          .limit(20); // Limit to recent 20 orders for the dashboard

        const pipelineCounts = {
          preproduction: 0,
          production: 0,
          qc: 0,
          packing: 0,
          totalOrders: 0,
        };

        orders?.forEach(order => {
          // Increment total orders count
          pipelineCounts.totalOrders++;

          switch (order.status) {
            case 'incoming':
            case 'pending':
              pipelineCounts.preproduction++;
              break;
            case 'in_production':
              pipelineCounts.production++;
              break;
            case 'qc':
              pipelineCounts.qc++;
              break;
            case 'ready_for_packing':
              pipelineCounts.packing++;
              break;
          }
        });

        // Count orders with missing components
        const missingInventoryCount = (detailedOrders || []).filter(
          (order) => order.missing_components && Array.isArray(order.missing_components) && order.missing_components.length > 0
        ).length;

        setDashboardData({
          totalUsers: totalUsersCount || 0,
          missingMMR: missingMMRCount || 0,
          missingInventory: missingInventoryCount,
          orderPipeline: pipelineCounts,
          orders: orders || [],
          detailedOrders: detailedOrders || [],
        });
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      }
    };

    fetchDashboardData();
  }, [supabase]);

  // Chart data for order status trends by month
  const chartData = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const monthlyData: { [key: string]: { [status: string]: number } } = {};

    // Initialize all months with zero counts for each status
    const statuses = ["incoming", "pending", "in_production", "qc", "ready_for_packing", "completed", "shipped", "cancelled"];
    for (let month = 0; month < 12; month++) {
      const monthKey = `${currentYear}-${String(month + 1).padStart(2, '0')}`;
      monthlyData[monthKey] = {};
      statuses.forEach(status => {
        monthlyData[monthKey][status] = 0;
      });
    }

    // Count orders by month and status
    dashboardData.orders.forEach((order) => {
      const orderDate = new Date(order.created_at);
      if (orderDate.getFullYear() === currentYear) {
        const monthKey = `${currentYear}-${String(orderDate.getMonth() + 1).padStart(2, '0')}`;
        if (monthlyData[monthKey] && monthlyData[monthKey][order.status] !== undefined) {
          monthlyData[monthKey][order.status]++;
        }
      }
    });

    // Convert to chart format
    return Object.entries(monthlyData).map(([month, statusCounts]) => ({
      month: new Date(month + '-01').toLocaleDateString('en-US', { month: 'short' }),
      ...statusCounts,
    }));
  }, [dashboardData.orders]);

  // Chart configuration
  const chartConfig = {
    incoming: {
      label: "Incoming",
      color: "#6b7280",
    },
    pending: {
      label: "Pending",
      color: "#3b82f6",
    },
    in_production: {
      label: "In Production",
      color: "#eab308",
    },
    qc: {
      label: "QC",
      color: "#8b5cf6",
    },
    ready_for_packing: {
      label: "Ready for Packing",
      color: "#10b981",
    },
    completed: {
      label: "Completed",
      color: "#059669",
    },
    shipped: {
      label: "Shipped",
      color: "#6366f1",
    },
    cancelled: {
      label: "Cancelled",
      color: "#ef4444",
    },
  };

  const stats = [
    { label: "Total Users", value: dashboardData.totalUsers.toString(), icon: Users },
    { label: "Inventory Missing", value: dashboardData.missingInventory.toString(), icon: AlertCircle },
    { label: "Missing MMR", value: dashboardData.missingMMR.toString(), icon: AlertCircle },
    { label: "Order Pipeline", value: "", icon: Package, isPipeline: true },
  ];

  const recentActivity = [
    { type: "success", message: "Order ORD-2024-001 completed and shipped", time: "2 hours ago" },
    { type: "warning", message: "Low stock alert: Rose Extract", time: "3 hours ago" },
    { type: "success", message: "New SOP generated for Vitamin C Cream", time: "5 hours ago" },
    { type: "warning", message: "Missing components for ORD-2024-002", time: "6 hours ago" },
    { type: "success", message: "Invoice generated for ORD-2024-003", time: "8 hours ago" },
  ];

  const performanceMetrics = [
    { label: "On-Time Delivery", value: "94%", target: "95%", progress: 94 },
    { label: "Customer Satisfaction", value: "4.8/5", target: "4.5/5", progress: 96 },
    { label: "Production Efficiency", value: "87%", target: "85%", progress: 87 },
    { label: "Inventory Accuracy", value: "99%", target: "98%", progress: 99 },
  ];

  // Order status sequence and progress calculation
  const statusSequence = ["incoming", "pending", "in_production", "qc", "ready_for_packing", "completed", "shipped"];

  const getOrderProgress = (status: string) => {
    const currentIndex = statusSequence.indexOf(status);
    if (currentIndex === -1) return { progress: 0, currentStep: 0, totalSteps: statusSequence.length };

    // If completed or shipped, show 100%
    if (status === "completed" || status === "shipped") {
      return { progress: 100, currentStep: statusSequence.length, totalSteps: statusSequence.length };
    }

    const progress = ((currentIndex + 1) / statusSequence.length) * 100;
    return { progress, currentStep: currentIndex + 1, totalSteps: statusSequence.length };
  };

  const getStatusLabel = (status: string) => {
    const labels: { [key: string]: string } = {
      incoming: "Incoming",
      pending: "Pending",
      in_production: "In Production",
      qc: "Quality Control",
      ready_for_packing: "Ready for Packing",
      completed: "Completed",
      shipped: "Shipped",
      cancelled: "Cancelled",
    };
    return labels[status] || status;
  };

  const allFilteredOrders = useMemo(() => {
    if (statusFilter === "all") return dashboardData.detailedOrders;
    return dashboardData.detailedOrders.filter(order => order.status === statusFilter);
  }, [dashboardData.detailedOrders, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter]);

  const totalPages = Math.ceil(allFilteredOrders.length / ITEMS_PER_PAGE);
  const filteredOrders = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return allFilteredOrders.slice(startIndex, endIndex);
  }, [allFilteredOrders, currentPage, ITEMS_PER_PAGE]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Admin Dashboard</h1>
          <p className="text-muted-foreground">Complete system overview and analytics</p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, idx) => (
          <Card key={idx} className="hover:shadow-md transition-all">
            <CardContent className="p-6">
              {stat.isPipeline ? (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center">
                      <stat.icon className="h-8 w-8 text-primary mr-2" />
                      <p className="text-sm text-muted-foreground">{stat.label}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold">{dashboardData.orderPipeline.totalOrders}</p>
                      <p className="text-xs text-muted-foreground">Total Orders</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      Preproduction ({dashboardData.orderPipeline.preproduction})
                    </span>
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                      Production ({dashboardData.orderPipeline.production})
                    </span>
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                      QC ({dashboardData.orderPipeline.qc})
                    </span>
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      Packing ({dashboardData.orderPipeline.packing})
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <stat.icon className="h-8 w-8 text-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">{stat.label}</p>
                  <p className="text-3xl font-bold">{stat.value}</p>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Order Status Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Order Status Trends ({new Date().getFullYear()})</CardTitle>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent />}
              />
              <Line
                type="monotone"
                dataKey="incoming"
                stroke={chartConfig.incoming.color}
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="pending"
                stroke={chartConfig.pending.color}
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="in_production"
                stroke={chartConfig.in_production.color}
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="qc"
                stroke={chartConfig.qc.color}
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="ready_for_packing"
                stroke={chartConfig.ready_for_packing.color}
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="completed"
                stroke={chartConfig.completed.color}
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="shipped"
                stroke={chartConfig.shipped.color}
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="cancelled"
                stroke={chartConfig.cancelled.color}
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Order Status Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Order Status Overview</CardTitle>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="incoming">Incoming</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in_production">In Production</SelectItem>
                <SelectItem value="qc">Quality Control</SelectItem>
                <SelectItem value="ready_for_packing">Ready for Packing</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="shipped">Shipped</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {filteredOrders.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No orders found</p>
            ) : (
              filteredOrders.map((order) => {
                const { progress, currentStep, totalSteps } = getOrderProgress(order.status);
                return (
                  <div key={order.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="font-medium">{order.order_code || order.id}</p>
                        <p className="text-sm text-muted-foreground">
                          {getStatusLabel(order.status)} • Step {currentStep} of {totalSteps}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">{Math.round(progress)}% Complete</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(order.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <Progress value={progress} className="h-3" />
                    <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                      {statusSequence.slice(0, totalSteps).map((step, idx) => (
                        <span
                          key={step}
                          className={`${
                            idx < currentStep ? "text-primary font-medium" : ""
                          }`}
                        >
                          {getStatusLabel(step)}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {allFilteredOrders.length > 0 && totalPages > 1 && (
            <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                Showing {allFilteredOrders.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1} to{" "}
                {Math.min(currentPage * ITEMS_PER_PAGE, allFilteredOrders.length)} of {allFilteredOrders.length} orders
              </p>
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => currentPage > 1 && handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                    />
                  </PaginationItem>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                    const isVisible =
                      page === 1 ||
                      page === totalPages ||
                      (page >= currentPage - 1 && page <= currentPage + 1);

                    if (!isVisible) {
                      if (page === currentPage - 2 || page === currentPage + 2) {
                        return (
                          <PaginationItem key={page}>
                            <span className="text-muted-foreground">...</span>
                          </PaginationItem>
                        );
                      }
                      return null;
                    }

                    return (
                      <PaginationItem key={page}>
                        <PaginationLink
                          onClick={() => handlePageChange(page)}
                          isActive={currentPage === page}
                          variant={currentPage === page ? "default" : "outline"}
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    );
                  })}
                  <PaginationItem>
                    <PaginationNext
                      onClick={() => currentPage < totalPages && handlePageChange(currentPage + 1)}
                      disabled={currentPage === totalPages}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
