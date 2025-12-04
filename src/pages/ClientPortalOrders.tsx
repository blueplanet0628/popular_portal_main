import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Filter, Download, Calendar, Package, Users } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  getClientPortalOrders,
  searchClientPortalOrders,
  getClientPortalOrdersByStatus,
  getClientPortalOrderStats,
  type ClientPortalOrder,
} from "@/lib/client-portal-management";
import { format } from "date-fns";

export default function ClientPortalOrders() {
  const [orders, setOrders] = useState<ClientPortalOrder[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<ClientPortalOrder[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<{
    total: number;
    byStatus: Record<string, number>;
    totalQuantity: number;
  } | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadOrders();
    loadStats();
  }, []);

  useEffect(() => {
    filterOrders();
  }, [orders, searchQuery, statusFilter]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const data = await getClientPortalOrders();
      setOrders(data);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load client portal orders",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const statsData = await getClientPortalOrderStats();
      setStats(statsData);
    } catch (error) {
      console.error("Failed to load stats:", error);
    }
  };

  const filterOrders = async () => {
    let filtered = orders;

    if (statusFilter !== "all") {
      filtered = await getClientPortalOrdersByStatus(statusFilter);
    }

    if (searchQuery) {
      filtered = await searchClientPortalOrders(searchQuery);
    }

    setFilteredOrders(filtered);
  };

  const getStatusColor = (status?: string) => {
    if (!status) return "default";
    
    const statusLower = status.toLowerCase();
    if (statusLower.includes("complete") || statusLower.includes("done")) return "default";
    if (statusLower.includes("progress") || statusLower.includes("processing")) return "secondary";
    if (statusLower.includes("pending") || statusLower.includes("waiting")) return "outline";
    if (statusLower.includes("cancelled") || statusLower.includes("failed")) return "destructive";
    return "default";
  };

  const exportToCSV = () => {
    const headers = [
      "Order ID",
      "Batch #",
      "Clients",
      "Product & Formulas",
      "Qty Ordered",
      "Scheduled Date",
      "Status",
    ];

    const csvData = filteredOrders.map((order) => [
      order.order_id,
      order.batch_number || "",
      order.clients || "",
      order.product_formulas || "",
      order.qty_ordered || "",
      order.scheduled_date ? format(new Date(order.scheduled_date), "yyyy-MM-dd") : "",
      order.status || "",
    ]);

    const csvContent = [
      headers.join(","),
      ...csvData.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `client-portal-orders-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Client Portal Orders</h1>
          <p className="text-muted-foreground">
            View and manage orders synced from Notion
          </p>
        </div>
        <Button variant="outline" className="gap-2" onClick={exportToCSV}>
          <Download className="h-4 w-4" />
          Export
        </Button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Quantity</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalQuantity}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Unique Clients</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {new Set(orders.map((o) => o.clients).filter(Boolean)).size}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by order ID, client, or product..."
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
                {stats &&
                  Object.keys(stats.byStatus).map((status) => (
                    <SelectItem key={status} value={status}>
                      {status} ({stats.byStatus[status]})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Results count */}
      <div className="text-sm text-muted-foreground">
        Showing {filteredOrders.length} of {orders.length} orders
      </div>

      {/* Orders Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center">
              <p className="text-muted-foreground">Loading orders...</p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-muted-foreground">
                No orders found matching your criteria
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Batch #</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Product & Formulas</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead>Scheduled Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-medium">{order.order_id}</TableCell>
                    <TableCell>{order.batch_number || "-"}</TableCell>
                    <TableCell>{order.clients || "-"}</TableCell>
                    <TableCell className="max-w-xs truncate">
                      {order.product_formulas || "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      {order.qty_ordered || "-"}
                    </TableCell>
                    <TableCell>
                      {order.scheduled_date
                        ? format(new Date(order.scheduled_date), "MMM dd, yyyy")
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {order.status ? (
                        <Badge variant={getStatusColor(order.status)}>
                          {order.status}
                        </Badge>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}