import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Filter, Plus, Package, Clock, CheckCircle, AlertCircle } from "lucide-react";
import { OrderCard } from "@/components/OrderCard";
import { getMyOrders, type OrderWithProduct } from "@/lib/order-management";
import { useToast } from "@/hooks/use-toast";
import { usePlaceOrder } from "@/contexts/PlaceOrderContext";
import { format } from "date-fns";

export default function ClientOrders() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [orders, setOrders] = useState<OrderWithProduct[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  const { toast } = useToast();
  const { openPlaceOrder, setOnOrderPlaced } = usePlaceOrder();

  // Load orders on mount and register callback
  useEffect(() => {
    loadOrders();
    
    // Register callback to refresh orders when new order is placed
    setOnOrderPlaced(() => loadOrders);
    
    // Cleanup callback when component unmounts
    return () => {
      setOnOrderPlaced(null);
    };
  }, [setOnOrderPlaced]);

  const loadOrders = async () => {
    try {
      setOrdersLoading(true);
      const data = await getMyOrders();
      setOrders(data);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load orders",
        variant: "destructive",
      });
    } finally {
      setOrdersLoading(false);
    }
  };

  const mapOrderStatus = (status: string): "pending" | "production" | "shipped" | "missing" => {
    if (status === "in_production" || status === "qc" || status === "ready_for_packing") return "production";
    if (status === "completed" || status === "shipped") return "shipped";
    return "pending";
  };

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      (order.order_code?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
      order.product.name.toLowerCase().includes(searchQuery.toLowerCase());
    
    const mappedStatus = mapOrderStatus(order.status);
    const hasMissingComponents = order.missing_components && order.missing_components.length > 0;
    const displayStatus = hasMissingComponents ? "missing" : mappedStatus;
    
    const matchesStatus = statusFilter === "all" || displayStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Calculate stats
  const stats = [
    { 
      label: "Active Orders", 
      value: orders.filter(o => {
        const status = mapOrderStatus(o.status);
        return status === "production";
      }).length.toString(), 
      icon: Package, 
      color: "text-status-production" 
    },
    { 
      label: "Pending", 
      value: orders.filter(o => mapOrderStatus(o.status) === "pending").length.toString(), 
      icon: Clock, 
      color: "text-status-pending" 
    },
    { 
      label: "Completed", 
      value: orders.filter(o => mapOrderStatus(o.status) === "shipped").length.toString(), 
      icon: CheckCircle, 
      color: "text-status-completed" 
    },
    { 
      label: "Issues", 
      value: orders.filter(o => o.missing_components && o.missing_components.length > 0).length.toString(), 
      icon: AlertCircle, 
      color: "text-status-missing" 
    },
  ];

  // Get orders in production with progress
  const ordersInProduction = orders.filter(o => {
    const status = mapOrderStatus(o.status);
    const hasMissing = o.missing_components && o.missing_components.length > 0;
    return status === "production" && !hasMissing;
  });

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">My Orders</h1>
          <p className="text-muted-foreground">Track your orders and production status</p>
        </div>
        <Button onClick={openPlaceOrder} className="gap-2">
          <Plus className="h-4 w-4" />
          Place Order
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, idx) => (
          <Card key={idx}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{stat.label}</p>
                  <p className="text-3xl font-bold">{stat.value}</p>
                </div>
                <stat.icon className={`h-8 w-8 ${stat.color}`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by order ID or product name..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-48">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="production">In Production</SelectItem>
                <SelectItem value="shipped">Shipped</SelectItem>
                <SelectItem value="missing">Missing Items</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Results count */}
      <div className="text-sm text-muted-foreground">
        Showing {filteredOrders.length} of {orders.length} orders
      </div>

      {/* Orders Grid */}
      {ordersLoading ? (
        <Card>
          <CardContent className="p-12 text-center">
            <p className="text-muted-foreground">Loading orders...</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredOrders.map((order) => {
              const mappedStatus = mapOrderStatus(order.status);
              const hasMissingComponents = order.missing_components && order.missing_components.length > 0;
              const displayStatus = hasMissingComponents ? "missing" : mappedStatus;
              
              return (
                <OrderCard
                  key={order.id}
                  orderId={order.order_code || order.id}
                  productName={order.product.name}
                  quantity={order.quantity}
                  status={displayStatus}
                  orderDate={format(new Date(order.created_at), "MMM dd, yyyy")}
                  estimatedDate={order.delivery_date ? format(new Date(order.delivery_date), "MMM dd, yyyy") : undefined}
                  missingItems={order.missing_components || undefined}
                  progress={displayStatus === "production" ? 50 : undefined}
                />
              );
            })}
          </div>

          {filteredOrders.length === 0 && (
            <Card>
              <CardContent className="p-12 text-center">
                <p className="text-muted-foreground">No orders found matching your criteria</p>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Production Timeline */}
      {ordersInProduction.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Production Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {ordersInProduction.map((order) => (
                <div key={order.id} className="flex items-center gap-4">
                  <div className="flex-shrink-0 w-32 text-sm font-medium truncate">{order.product.name}</div>
                  <div className="flex-1">
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-primary transition-all"
                        style={{ width: `50%` }}
                      />
                    </div>
                  </div>
                  <div className="flex-shrink-0 w-20 text-right text-sm text-muted-foreground">
                    50%
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}