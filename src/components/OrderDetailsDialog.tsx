import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, Loader2 } from "lucide-react";
import { 
  getOrderWithShippingById, 
  getOrderInventoryWithSuppliers,
  type OrderWithShipping,
  type InventoryWithSupplier 
} from "@/lib/order-management";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface OrderDetailsDialogProps {
  orderId: string;
  orderCode: string;
}

export function OrderDetailsDialog({ orderId, orderCode }: OrderDetailsDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [orderDetails, setOrderDetails] = useState<OrderWithShipping | null>(null);
  const [inventoryItems, setInventoryItems] = useState<InventoryWithSupplier[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    if (open && !orderDetails) {
      loadOrderDetails();
    }
  }, [open]);

  const loadOrderDetails = async () => {
    try {
      setLoading(true);
      const [orderData, inventoryData] = await Promise.all([
        getOrderWithShippingById(orderId),
        getOrderInventoryWithSuppliers(orderId)
      ]);
      
      let finalOrderData = orderData;
      
      if (orderData && !orderData.company_name && orderData.customer_id) {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("company_name")
          .eq("id", orderData.customer_id)
          .single();
        
        if (profileData?.company_name) {
          finalOrderData = {
            ...orderData,
            company_name: profileData.company_name
          };
        }
      }
      
      setOrderDetails(finalOrderData);
      setInventoryItems(inventoryData);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to load order details",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "default";
      case "in_production":
        return "secondary";
      case "approved":
        return "secondary";
      case "pending":
        return "outline";
      case "cancelled":
        return "destructive";
      case "draft":
        return "outline";
      default:
        return "default";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "in_production":
        return "In Production";
      case "approved":
        return "Approved";
      case "pending":
        return "Pending";
      case "completed":
        return "Completed";
      case "cancelled":
        return "Cancelled";
      case "draft":
        return "Draft";
      default:
        return status;
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Eye className="h-4 w-4" />
          Details View
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Order Details</DialogTitle>
          <DialogDescription>
            Complete information for order {orderCode}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : orderDetails ? (
          <div className="space-y-6">
            {/* Order Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2">Order Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Order Code</p>
                  <p className="text-sm font-semibold">{orderDetails.order_code || orderDetails.id}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Status</p>
                  <Badge variant={getStatusColor(orderDetails.status)}>
                    {getStatusLabel(orderDetails.status)}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Product Name</p>
                  <p className="text-sm">{orderDetails.product_name || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Product Category</p>
                  <p className="text-sm">{orderDetails.product_category || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Quantity</p>
                  <p className="text-sm font-semibold">{orderDetails.quantity}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Delivery Date</p>
                  <p className="text-sm">
                    {orderDetails.delivery_date
                      ? format(new Date(orderDetails.delivery_date), "MMM dd, yyyy")
                      : "Not specified"}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Created At</p>
                  <p className="text-sm">
                    {format(new Date(orderDetails.created_at), "MMM dd, yyyy HH:mm")}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Updated At</p>
                  <p className="text-sm">
                    {format(new Date(orderDetails.updated_at), "MMM dd, yyyy HH:mm")}
                  </p>
                </div>
              </div>
            </div>

            {/* Special Notes */}
            {orderDetails.special_notes && (
              <div className="space-y-2">
                <h3 className="text-lg font-semibold border-b pb-2">Special Notes</h3>
                <p className="text-sm whitespace-pre-wrap">{orderDetails.special_notes}</p>
              </div>
            )}

            {/* Missing Components */}
            {orderDetails.missing_components && orderDetails.missing_components.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-lg font-semibold border-b pb-2">Missing Components</h3>
                <ul className="list-disc list-inside space-y-1">
                  {orderDetails.missing_components.map((component, index) => (
                    <li key={index} className="text-sm text-status-missing">
                      {component}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Inventory & Suppliers */}
            {inventoryItems.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold border-b pb-2">Required Inventory & Suppliers</h3>
                <div className="space-y-3">
                  {inventoryItems.map((item, index) => (
                    <div key={index} className="border rounded-lg p-3 bg-muted/30">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <p className="font-medium">{item.inventory_name}</p>
                          <p className="text-xs text-muted-foreground capitalize">{item.inventory_type}</p>
                        </div>
                        <Badge variant="outline" className="ml-2">
                          {item.required_quantity} {item.unit || 'units'}
                        </Badge>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">Supplier:</p>
                        <p className="text-sm">{item.suppliers || 'N/A'}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 p-3 bg-primary/5 border border-primary/20 rounded-md">
                  <p className="text-sm font-medium text-muted-foreground mb-1">All Suppliers for this Order:</p>
                  <p className="text-sm font-semibold">
                    {Array.from(new Set(
                      inventoryItems
                        .map(item => item.suppliers)
                        .filter(s => s)
                        .flatMap(s => s!.split(',').map(name => name.trim()))
                    )).sort().join(', ') || 'No suppliers assigned'}
                  </p>
                </div>
              </div>
            )}

            {/* Customer & Shipping Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2">Customer & Shipping Information</h3>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Company Name</p>
                  <p className="text-sm">{orderDetails.company_name || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Contact Name</p>
                  <p className="text-sm">{orderDetails.contact_name || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Email</p>
                  <p className="text-sm">{orderDetails.email || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Phone</p>
                  <p className="text-sm">{orderDetails.phone || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Shipping Address</p>
                  <p className="text-sm whitespace-pre-wrap">
                    {orderDetails.shipping_address || "N/A"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center">
            <p className="text-muted-foreground">No order details available</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}