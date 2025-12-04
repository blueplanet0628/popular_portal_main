import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Filter, Download, Package, AlertCircle, ExternalLink, Play, ChevronLeft, ChevronRight, Zap } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { getAllOrders, type OrderWithProduct, updateOrderStatus, startProduction, cancelOrder, uploadCOA } from "@/lib/order-management";
import { MissingComponentsManager } from "@/components/MissingComponentsManager";
import { OrderInventoryManager } from "@/components/OrderInventoryManager";
import { OrderDetailsDialog } from "@/components/OrderDetailsDialog";
import { openFileInBrowser } from "@/lib/product-management";
import { initiateQuickBooksOAuth, isQuickBooksConnected, createQuickBooksInvoice } from "@/lib/quickbooks-management";
import { supabase } from "@/lib/supabase";
import { format } from "date-fns";

export default function OrderManagement() {
  const [orders, setOrders] = useState<OrderWithProduct[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<OrderWithProduct[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [invoiceDialogOpen, setInvoiceDialogOpen] = useState(false);
  const [invoicePrice, setInvoicePrice] = useState("");
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [pendingOrderStatus, setPendingOrderStatus] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [pendingCancelOrderId, setPendingCancelOrderId] = useState<string | null>(null);
  const [pendingCancelCurrentStatus, setPendingCancelCurrentStatus] = useState<string | null>(null);
  const [coaDialogOpen, setCoaDialogOpen] = useState(false);
  const [pendingCoaOrderId, setPendingCoaOrderId] = useState<string | null>(null);
  const [coaFile, setCoaFile] = useState<File | null>(null);
  const [coaUploading, setCoaUploading] = useState(false);
  const [batchDialogOpen, setBatchDialogOpen] = useState(false);
  const [pendingBatchOrderId, setPendingBatchOrderId] = useState<string | null>(null);
  const [batchNumber, setBatchNumber] = useState("");
  const [quickbooksConnected, setQuickbooksConnected] = useState(false);
  const [quickbooksLoading, setQuickbooksLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [inventoryVerificationOrderId, setInventoryVerificationOrderId] = useState<string | null>(null);
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const ITEMS_PER_PAGE = isMobile ? 1 : 5;

  useEffect(() => {
    loadOrders();
    checkQuickBooksStatus();
  }, []);

  const checkQuickBooksStatus = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const connected = await isQuickBooksConnected(user.id);
        setQuickbooksConnected(connected);
      }
    } catch (error) {
      console.error('Error checking QuickBooks status:', error);
    }
  };

  useEffect(() => {
    filterOrders();
    setCurrentPage(1); // Reset to first page when filters change
  }, [orders, searchQuery, statusFilter, ITEMS_PER_PAGE]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const data = await getAllOrders();
      setOrders(data);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load orders",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filterOrders = () => {
    let filtered = orders;

    if (statusFilter !== "all") {
      filtered = filtered.filter((order) => order.status === statusFilter);
    }

    if (searchQuery) {
      filtered = filtered.filter(
        (order) =>
          (order.order_code?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
          order.product.product_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    setFilteredOrders(filtered);
  };

  // Calculate pagination
  const totalPages = Math.ceil(filteredOrders.length / ITEMS_PER_PAGE);
  const paginatedOrders = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return filteredOrders.slice(startIndex, endIndex);
  }, [filteredOrders, currentPage, ITEMS_PER_PAGE]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "default";
      case "shipped":
        return "default";
      case "in_production":
        return "secondary";
      case "pending":
        return "secondary";
      case "qc":
        return "secondary";
      case "ready_for_packing":
        return "secondary";
      case "incoming":
        return "outline";
      case "cancelled":
        return "destructive";
      default:
        return "default";
    }
  };

  const getStatusColorClasses = (status: string) => {
    switch (status) {
      case "incoming":
      case "pending":
        return "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100";
      case "in_production":
        return "bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100";
      case "qc":
        return "bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100";
      case "ready_for_packing":
        return "bg-green-50 text-green-700 border-green-200 hover:bg-green-100";
      case "completed":
        return "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100";
      case "shipped":
        return "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100";
      case "cancelled":
        return "bg-red-50 text-red-700 border-red-200 hover:bg-red-100";
      default:
        return "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "incoming":
        return "Incoming";
      case "pending":
        return "Pending";
      case "in_production":
        return "In Production";
      case "qc":
        return "QC";
      case "ready_for_packing":
        return "Ready for Packing";
      case "completed":
        return "Completed";
      case "shipped":
        return "Shipped";
      case "cancelled":
        return "Cancelled";
      default:
        return status;
    }
  };

  const getAllowedNextStatuses = (currentStatus: string) => {
    const statusSequence = ["incoming", "pending", "in_production", "qc", "ready_for_packing"];
    const currentIndex = statusSequence.indexOf(currentStatus);

    // Start with current status (for UI purposes)
    const allowedStatuses = [currentStatus];

    // For "incoming" status, show "pending" but it will trigger inventory verification dialog
    if (currentStatus === "incoming") {
      allowedStatuses.push("pending");
      allowedStatuses.push("cancelled");
      return allowedStatuses;
    }

    // If current status is in the sequence, allow the next status
    if (currentIndex !== -1 && currentIndex < statusSequence.length - 1) {
      allowedStatuses.push(statusSequence[currentIndex + 1]);
    }

    // If current status is "ready_for_packing", allow final states
    if (currentStatus === "ready_for_packing") {
      allowedStatuses.push("completed", "shipped");
    }

    // Always allow cancellation from any status (at the end)
    allowedStatuses.push("cancelled");

    return allowedStatuses;
  };

  const handleConnectQuickBooks = async () => {
    if (!userId) {
      toast({
        title: "Error",
        description: "User not authenticated",
        variant: "destructive",
      });
      return;
    }

    try {
      setQuickbooksLoading(true);
      await initiateQuickBooksOAuth(userId);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Failed to initiate QuickBooks connection";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setQuickbooksLoading(false);
    }
  };

  const handleDisconnectQuickBooks = async () => {
    if (!userId) {
      toast({
        title: "Error",
        description: "User not authenticated",
        variant: "destructive",
      });
      return;
    }

    try {
      const { error } = await supabase
        .from('quickbooks_credentials')
        .delete()
        .eq('user_id', userId);

      if (error) throw error;

      setQuickbooksConnected(false);
      toast({
        title: "Success",
        description: "QuickBooks connection removed",
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Failed to disconnect QuickBooks";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleStatusChange = async (orderId: string, newStatus: string, currentStatus: string) => {
    if (currentStatus === "incoming" && newStatus === "pending") {
      setInventoryVerificationOrderId(orderId);
      return;
    }

    if (newStatus === "completed") {
      setInvoicePrice("");
      setPendingOrderId(orderId);
      setPendingOrderStatus(newStatus);
      setInvoiceDialogOpen(true);
      return;
    }

    if (newStatus === "cancelled") {
      setPendingCancelOrderId(orderId);
      setPendingCancelCurrentStatus(currentStatus);
      setCancelDialogOpen(true);
      return;
    }

    if (currentStatus === "in_production" && newStatus === "qc") {
      setBatchNumber("");
      setPendingBatchOrderId(orderId);
      setBatchDialogOpen(true);
      return;
    }

    if (currentStatus === "qc" && newStatus === "ready_for_packing") {
      setPendingCoaOrderId(orderId);
      setCoaDialogOpen(true);
      return;
    }

    try {
      // Regular status update
      await updateOrderStatus(orderId, newStatus as any);
      toast({
        title: "Success",
        description: "Order status updated successfully",
      });
      loadOrders();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update order status",
        variant: "destructive",
      });
    }
  };

  const handleInvoiceDialogYes = async () => {
    if (!pendingOrderId || !invoicePrice.trim()) {
      toast({
        title: "Error",
        description: "Please enter a service price",
        variant: "destructive",
      });
      return;
    }

    try {
      const servicePriceNum = parseFloat(invoicePrice);
      if (isNaN(servicePriceNum) || servicePriceNum < 0) {
        toast({
          title: "Error",
          description: "Please enter a valid service price",
          variant: "destructive",
        });
        return;
      }

      if (quickbooksConnected) {
        // Create invoice in QuickBooks
        const result = await createQuickBooksInvoice(pendingOrderId, servicePriceNum);
        toast({
          title: "Success",
          description: `Invoice created in QuickBooks (Invoice #${result.invoiceNumber})`,
        });
      } else {
        // Fallback: just update order status without QB integration
        await updateOrderStatus(pendingOrderId, "completed" as unknown);
        toast({
          title: "Success",
          description: `Order completed. Service price: $${invoicePrice}`,
        });
      }

      setInvoiceDialogOpen(false);
      setInvoicePrice("");
      setPendingOrderId(null);
      setPendingOrderStatus(null);
      loadOrders();
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Failed to complete order";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleInvoiceDialogNo = async () => {
    if (!pendingOrderId) return;

    try {
      await updateOrderStatus(pendingOrderId, "completed" as any);
      toast({
        title: "Success",
        description: "Order completed without creating invoice",
      });
      setInvoiceDialogOpen(false);
      setInvoicePrice("");
      setPendingOrderId(null);
      setPendingOrderStatus(null);
      loadOrders();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to complete order",
        variant: "destructive",
      });
    }
  };

  const handleInvoiceDialogCancel = () => {
    setInvoiceDialogOpen(false);
    setInvoicePrice("");
    setPendingOrderId(null);
    setPendingOrderStatus(null);
  };

  const handleCancelDialogConfirm = async () => {
    if (!pendingCancelOrderId || !pendingCancelCurrentStatus) return;

    try {
      // If changing to cancelled and order was in production, restore inventory
      if (pendingCancelCurrentStatus === "in_production") {
        const result = await cancelOrder(pendingCancelOrderId, true);
        const restoredCount = result.inventoryResult?.total_restored || 0;
        toast({
          title: "Success",
          description: `Order cancelled successfully. ${restoredCount} inventory item(s) restored.`,
        });
      } else {
        // Just cancel without restoring inventory
        await cancelOrder(pendingCancelOrderId, false);
        toast({
          title: "Success",
          description: "Order cancelled successfully",
        });
      }
      loadOrders();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel order",
        variant: "destructive",
      });
    } finally {
      setCancelDialogOpen(false);
      setPendingCancelOrderId(null);
      setPendingCancelCurrentStatus(null);
    }
  };

  const handleCancelDialogCancel = () => {
    setCancelDialogOpen(false);
    setPendingCancelOrderId(null);
    setPendingCancelCurrentStatus(null);
  };

  const handleCoaDialogConfirm = async () => {
    if (!pendingCoaOrderId || !coaFile) {
      toast({
        title: "Error",
        description: "Please select a COA file",
        variant: "destructive",
      });
      return;
    }

    try {
      setCoaUploading(true);
      await uploadCOA(pendingCoaOrderId, coaFile);
      await updateOrderStatus(pendingCoaOrderId, "ready_for_packing" as any);
      toast({
        title: "Success",
        description: "COA uploaded and order status updated to Ready for Packing",
      });
      loadOrders();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to upload COA",
        variant: "destructive",
      });
    } finally {
      setCoaUploading(false);
      setCoaDialogOpen(false);
      setPendingCoaOrderId(null);
      setCoaFile(null);
    }
  };

  const handleCoaDialogCancel = () => {
    setCoaDialogOpen(false);
    setPendingCoaOrderId(null);
    setCoaFile(null);
  };

  const handleBatchDialogConfirm = async () => {
    if (!pendingBatchOrderId || !batchNumber.trim()) {
      toast({
        title: "Error",
        description: "Please enter a batch number",
        variant: "destructive",
      });
      return;
    }

    try {
      // Update order with batch number and status
      const { error } = await supabase
        .from('orders')
        .update({
          batch_number: batchNumber.trim(),
          status: 'qc'
        })
        .eq('id', pendingBatchOrderId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Order moved to QC with batch number",
      });
      loadOrders();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update order",
        variant: "destructive",
      });
    } finally {
      setBatchDialogOpen(false);
      setPendingBatchOrderId(null);
      setBatchNumber("");
    }
  };

  const handleBatchDialogCancel = () => {
    setBatchDialogOpen(false);
    setPendingBatchOrderId(null);
    setBatchNumber("");
  };

  const handleStartProduction = async (orderId: string) => {
    try {
      const result = await startProduction(orderId);
      
      // Show success message with details
      const deductedCount = result.inventoryResult.total_deducted;
      toast({
        title: "Success",
        description: `Production started successfully. ${deductedCount} inventory item(s) deducted.`,
      });
      loadOrders();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to start production",
        variant: "destructive",
      });
    }
  };

  const handleFileClick = (url: string | null, type: string) => {
    try {
      openFileInBrowser(url);
    } catch (error: any) {
      toast({
        title: "No File",
        description: error.message || `No ${type} file available for this product`,
        variant: "destructive",
      });
    }
  };

  const exportToCSV = () => {
    const headers = [
      "Internal Code",
      "Product",
      "Quantity",
      "Status",
      "Missing Components",
      "Delivery Date",
      "Created At",
    ];

    const csvData = filteredOrders.map((order) => [
      order.order_code || order.id,
      order.product.product_name,
      order.quantity,
      order.status,
      order.missing_components?.join("; ") || "",
      order.delivery_date ? format(new Date(order.delivery_date), "yyyy-MM-dd") : "",
      format(new Date(order.created_at), "yyyy-MM-dd HH:mm"),
    ]);

    const csvContent = [
      headers.join(","),
      ...csvData.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const stats = {
    total: orders.length,
    preProduction: orders.filter((o) => o.status === "incoming" || o.status === "pending").length,
    production: orders.filter((o) => o.status === "in_production").length,
    qc: orders.filter((o) => o.status === "qc").length,
    packing: orders.filter((o) => o.status === "ready_for_packing").length,
    completed: orders.filter((o) => o.status === "completed").length,
    shipped: orders.filter((o) => o.status === "shipped").length,
    cancelled: orders.filter((o) => o.status === "cancelled").length,
    withMissingComponents: orders.filter((o) => o.missing_components && o.missing_components.length > 0).length,
    missingMMR: orders.filter((o) => !o.product?.mmr_url).length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold mb-2">Order Management</h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Manage all customer orders and track missing components
          </p>
        </div>
        <Button variant="outline" className="gap-2 w-full sm:w-auto" onClick={exportToCSV}>
          <Download className="h-4 w-4" />
          <span className="hidden sm:inline">Export</span>
          <span className="sm:hidden">Export CSV</span>
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Order Status Overview */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
            <CardTitle className="text-sm font-medium">Order Pipeline</CardTitle>
            <div className="text-right">
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">Total Orders</p>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                Pre Production ({stats.preProduction})
              </span>
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                Production ({stats.production})
              </span>
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                QC ({stats.qc})
              </span>
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                Packing ({stats.packing})
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Inventory Missing */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
            <CardTitle className="text-sm font-medium">Inventory Missing</CardTitle>
            <AlertCircle className="h-6 w-6 text-status-missing" />
          </CardHeader>
          <CardContent className="p-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Orders with Missing Components</span>
                <span className="text-lg font-bold text-status-missing">{stats.withMissingComponents}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                Orders that cannot proceed due to missing inventory components
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Missing MMR */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
            <CardTitle className="text-sm font-medium">Missing MMR</CardTitle>
            <AlertCircle className="h-6 w-6 text-orange-500" />
          </CardHeader>
          <CardContent className="p-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Orders without MMR</span>
                <span className="text-lg font-bold text-orange-500">{stats.missingMMR}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                Orders for products that lack Manufacturing Master Records
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col gap-3 sm:gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by order code or product name..."
                className="pl-10 text-sm sm:text-base"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-48">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="incoming">Incoming</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_production">In Production</SelectItem>
                  <SelectItem value="qc">QC</SelectItem>
                  <SelectItem value="ready_for_packing">Ready for Packing</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="shipped">Shipped</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
              {quickbooksConnected ? (
                <>
                  <Badge variant="default" className="w-full sm:w-auto justify-center">
                    <Zap className="h-3 w-3 mr-2" />
                    QuickBooks Connected
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDisconnectQuickBooks}
                    className="w-full sm:w-auto text-xs"
                  >
                    Disconnect QB
                  </Button>
                </>
              ) : (
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleConnectQuickBooks}
                  disabled={quickbooksLoading}
                  className="w-full sm:w-auto gap-1 text-xs"
                >
                    <Zap className="h-3 w-3" />
                    Connect QuickBooks
                  </Button>
                )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results count */}
      <div className="text-xs sm:text-sm text-muted-foreground px-1">
        Showing {filteredOrders.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1} to{" "}
        {Math.min(currentPage * ITEMS_PER_PAGE, filteredOrders.length)} of {filteredOrders.length} orders
        {statusFilter !== "all" || searchQuery ? ` (filtered from ${orders.length} total)` : ""}
      </div>

      {/* Orders Table - Desktop View */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 sm:p-12 text-center">
              <p className="text-muted-foreground text-sm sm:text-base">Loading orders...</p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-8 sm:p-12 text-center">
              <p className="text-muted-foreground text-sm sm:text-base">
                No orders found matching your criteria
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden lg:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order Code</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>SOP/MMR</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Missing Components</TableHead>
                      <TableHead>Delivery Date</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="text-right">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedOrders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-medium">{order.order_code || order.id}</TableCell>
                        <TableCell>{order.product.product_name}</TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            {order.product.formula_url ? (
                              <Button
                                variant="link"
                                size="sm"
                                className="h-auto p-0 text-xs justify-start"
                                onClick={() => handleFileClick(order.product.formula_url, "Formula")}
                              >
                                View Formula <ExternalLink className="h-3 w-3 ml-1" />
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">No Formula</span>
                            )}
                            {order.product.mmr_url ? (
                              <Button
                                variant="link"
                                size="sm"
                                className="h-auto p-0 text-xs justify-start"
                                onClick={() => handleFileClick(order.product.mmr_url, "MMR")}
                              >
                                View MMR <ExternalLink className="h-3 w-3 ml-1" />
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">No MMR</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{order.quantity}</TableCell>
                        <TableCell>
                          <Select
                            value={order.status}
                            onValueChange={(value) => handleStatusChange(order.id, value, order.status)}
                          >
                            <SelectTrigger className="w-[140px] border-0 p-0">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColorClasses(order.status)}`}>
                                {getStatusLabel(order.status)}
                              </span>
                            </SelectTrigger>
                            <SelectContent>
                              {getAllowedNextStatuses(order.status).map((status) => (
                                <SelectItem key={status} value={status} className="cursor-pointer">
                                  <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColorClasses(status)}`}>
                                    {getStatusLabel(status)}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          {order.missing_components && order.missing_components.length > 0 ? (
                            <div className="flex items-center gap-2">
                              <AlertCircle className="h-4 w-4 text-status-missing" />
                              <span className="text-sm text-status-missing">
                                {order.missing_components.length} item(s)
                              </span>
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">None</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {order.delivery_date
                            ? format(new Date(order.delivery_date), "MMM dd, yyyy")
                            : "-"}
                        </TableCell>
                        <TableCell>
                          {format(new Date(order.created_at), "MMM dd, yyyy")}
                        </TableCell>
                        <TableCell className="text-right">
                          <OrderDetailsDialog
                            orderId={order.id}
                            orderCode={order.order_code || order.id}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card View */}
              <div className="lg:hidden space-y-4 p-4 sm:p-6">
                {paginatedOrders.map((order) => (
                  <Card key={order.id} className="border">
                    <CardContent className="p-4 space-y-4">
                      {/* Header */}
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-3 border-b">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">Order Code</p>
                          <p className="text-sm sm:text-base font-medium truncate">{order.order_code || order.id}</p>
                        </div>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium border w-fit flex-shrink-0 ${getStatusColorClasses(order.status)}`}>
                          {getStatusLabel(order.status)}
                        </span>
                      </div>

                      {/* Product Info */}
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">Product</p>
                        <p className="text-sm font-medium">{order.product.product_name}</p>
                        
                        {/* Quantity */}
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Quantity:</span>
                          <span className="font-medium">{order.quantity}</span>
                        </div>

                        {/* Dates */}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <p className="text-muted-foreground">Created</p>
                            <p className="font-medium">{format(new Date(order.created_at), "MMM dd")}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Delivery</p>
                            <p className="font-medium">
                              {order.delivery_date
                                ? format(new Date(order.delivery_date), "MMM dd")
                                : "-"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Missing Components */}
                      {order.missing_components && order.missing_components.length > 0 && (
                        <div className="p-2 bg-destructive/10 rounded border border-destructive/20">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="h-4 w-4 text-status-missing flex-shrink-0" />
                            <span className="text-sm text-status-missing font-medium">
                              {order.missing_components.length} missing component(s)
                            </span>
                          </div>
                        </div>
                      )}

                      {/* SOP/MMR Links */}
                      <div className="flex flex-col gap-2">
                        <p className="text-xs text-muted-foreground">Documents</p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          {order.product.formula_url ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-auto p-2 text-xs justify-center gap-1"
                              onClick={() => handleFileClick(order.product.formula_url, "Formula")}
                            >
                              <ExternalLink className="h-3 w-3" />
                              Formula
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled
                              className="h-auto p-2 text-xs justify-center"
                            >
                              No Formula
                            </Button>
                          )}
                          {order.product.mmr_url ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-auto p-2 text-xs justify-center gap-1"
                              onClick={() => handleFileClick(order.product.mmr_url, "MMR")}
                            >
                              <ExternalLink className="h-3 w-3" />
                              MMR
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled
                              className="h-auto p-2 text-xs justify-center"
                            >
                              No MMR
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="space-y-2 pt-3 border-t">
                        <p className="text-xs text-muted-foreground">Actions</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="col-span-1 sm:col-span-2">
                            <Select
                              value={order.status}
                              onValueChange={(value) => handleStatusChange(order.id, value, order.status)}
                            >
                              <SelectTrigger className="w-full text-xs sm:text-sm border-0 p-0">
                                <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColorClasses(order.status)}`}>
                                  {getStatusLabel(order.status)}
                                </span>
                              </SelectTrigger>
                              <SelectContent>
                                {getAllowedNextStatuses(order.status).map((status) => (
                                  <SelectItem key={status} value={status} className="cursor-pointer">
                                    <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColorClasses(status)}`}>
                                      {getStatusLabel(status)}
                                    </span>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <OrderDetailsDialog
                            orderId={order.id}
                            orderCode={order.order_code || order.id}
                          />
                          <OrderInventoryManager
                            orderId={order.id}
                            orderCode={order.order_code || order.id}
                            orderQuantity={order.quantity}
                            currentStatus={order.status}
                            onUpdate={loadOrders}
                          />
                          {order.status !== "pending" && (
                            <MissingComponentsManager
                              orderId={order.id}
                              orderCode={order.order_code || order.id}
                              missingComponents={order.missing_components || []}
                              onUpdate={loadOrders}
                            />
                          )}

                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {!loading && filteredOrders.length > 0 && totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-1">
          <div className="text-xs sm:text-sm text-muted-foreground">
            Page {currentPage} of {totalPages}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => currentPage > 1 && handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="h-8 w-8 p-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            {/* Desktop Pagination Numbers */}
            <div className="hidden sm:flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                const showPage =
                  page === 1 ||
                  page === totalPages ||
                  (page >= currentPage - 1 && page <= currentPage + 1);

                if (!showPage) {
                  if (page === currentPage - 2 || page === currentPage + 2) {
                    return (
                      <span key={page} className="text-muted-foreground text-sm">
                        ...
                      </span>
                    );
                  }
                  return null;
                }

                return (
                  <Button
                    key={page}
                    variant={currentPage === page ? "default" : "outline"}
                    size="sm"
                    onClick={() => handlePageChange(page)}
                    className="h-8 w-8 p-0 text-xs"
                  >
                    {page}
                  </Button>
                );
              })}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => currentPage < totalPages && handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="h-8 w-8 p-0"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Invoice Dialog */}
      <Dialog open={invoiceDialogOpen} onOpenChange={setInvoiceDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Would you like to create an invoice?</DialogTitle>
            <DialogDescription>
              To create an invoice, please set the service price.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">$</span>
              <Input
                type="number"
                placeholder="Enter service price"
                value={invoicePrice}
                onChange={(e) => setInvoicePrice(e.target.value)}
                step="0.01"
                min="0"
                className="flex-1"
              />
              <span className="text-sm font-medium">USD</span>
            </div>
          </div>

          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={handleInvoiceDialogCancel}
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              onClick={handleInvoiceDialogNo}
            >
              No
            </Button>
            <Button
              onClick={handleInvoiceDialogYes}
            >
              Yes
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Order Cancellation</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel this order? This action cannot be undone.
              {pendingCancelCurrentStatus === "in_production" && " Inventory will be restored."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={handleCancelDialogCancel}
            >
              Keep Order
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancelDialogConfirm}
            >
              Cancel Order
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* COA Upload Dialog */}
      <Dialog open={coaDialogOpen} onOpenChange={setCoaDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Certificate of Analysis (COA)</DialogTitle>
            <DialogDescription>
              You must upload a COA file to transition this order from QC to Ready for Packing status.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label htmlFor="coa-file" className="text-sm font-medium">
                COA File
              </label>
              <Input
                id="coa-file"
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setCoaFile(file);
                  }
                }}
                className="cursor-pointer"
              />
              {coaFile && (
                <p className="text-sm text-muted-foreground">
                  Selected: {coaFile.name}
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={handleCoaDialogCancel}
              disabled={coaUploading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCoaDialogConfirm}
              disabled={!coaFile || coaUploading}
            >
              {coaUploading ? "Uploading..." : "Upload & Continue"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Batch Number Dialog */}
      <Dialog open={batchDialogOpen} onOpenChange={setBatchDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enter Batch Number</DialogTitle>
            <DialogDescription>
              Please enter the batch number to move this order from In Production to QC status.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label htmlFor="batch-number" className="text-sm font-medium">
                Batch Number
              </label>
              <Input
                id="batch-number"
                type="text"
                placeholder="Enter batch number"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                className="w-full"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={handleBatchDialogCancel}
            >
              Cancel
            </Button>
            <Button
              onClick={handleBatchDialogConfirm}
              disabled={!batchNumber.trim()}
            >
              Continue to QC
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Inventory Verification Dialog - Hidden trigger for incoming -> pending transition */}
      {inventoryVerificationOrderId && (
        <OrderInventoryManager
          orderId={inventoryVerificationOrderId}
          orderCode={orders.find((o) => o.id === inventoryVerificationOrderId)?.order_code || inventoryVerificationOrderId}
          orderQuantity={orders.find((o) => o.id === inventoryVerificationOrderId)?.quantity || 0}
          currentStatus="incoming"
          onUpdate={loadOrders}
          isOpen={true}
          onOpenChange={(open) => {
            if (!open) {
              setInventoryVerificationOrderId(null);
            }
          }}
        />
      )}
    </div>
  );
}