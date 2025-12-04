import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Minus, Loader2, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { getAllProducts, Product, filterProductsByUserNotionId } from "@/lib/product-management";
import { createOrder } from "@/lib/order-management";
import { usePlaceOrder } from "@/contexts/PlaceOrderContext";
import { useAuth } from "@/contexts/AuthContext";
import { useRole } from "@/contexts/RoleContext";

interface PlaceOrderSheetProps {
  onOrderPlaced?: () => void;
}

export function PlaceOrderSheet({ onOrderPlaced: onOrderPlacedProp }: PlaceOrderSheetProps) {
  const { isOpen, closePlaceOrder, onOrderPlaced: onOrderPlacedFromContext } = usePlaceOrder();
  const { userProfile, loading: authLoading } = useAuth();
  const { role } = useRole();
  
  // Use callback from context (passed by current page) or prop
  const onOrderPlaced = onOrderPlacedFromContext || onOrderPlacedProp;
  
  const [quantity, setQuantity] = useState(100);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [specialNotes, setSpecialNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);

  // Load products only for customers when sheet opens
  useEffect(() => {
    if (isOpen && !authLoading && role === "customer") {
      loadProducts();
    } else {
      // For non-customers (admin/pm), don't load products
      setIsLoadingProducts(false);
      setProducts([]);
    }
  }, [isOpen, authLoading, role]);

  const loadProducts = async () => {
    try {
      setIsLoadingProducts(true);
      
      if (!userProfile?.notion_id) {
        console.warn("User profile or notion_id not available");
        setProducts([]);
        return;
      }

      console.log("Loading all products for user with notion_id:", userProfile.notion_id);
      const allProducts = await getAllProducts();
      const filteredProducts = filterProductsByUserNotionId(allProducts, userProfile.notion_id);
      console.log("Filtered products:", filteredProducts);
      setProducts(filteredProducts);
    } catch (error) {
      toast.error("Failed to load products", {
        description: error instanceof Error ? error.message : "Unknown error occurred",
      });
    } finally {
      setIsLoadingProducts(false);
    }
  };

  const resetForm = () => {
    setSelectedProductId("");
    setQuantity(100);
    setDeliveryDate("");
    setSpecialNotes("");
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!selectedProductId) {
      toast.error("Please select a product");
      return;
    }

    if (quantity < 100) {
      toast.error("Minimum order quantity is 100 units");
      return;
    }

    try {
      setIsSubmitting(true);

      await createOrder({
        product_id: selectedProductId,
        quantity,
        delivery_date: deliveryDate || undefined,
        special_notes: specialNotes || undefined,
        status: "pending",
      });

      toast.success("Order submitted successfully!", {
        description: "Your order has been placed and is pending approval.",
      });

      resetForm();
      onOrderPlaced?.();
      closePlaceOrder();
    } catch (error) {
      toast.error("Failed to submit order", {
        description: error instanceof Error ? error.message : "Unknown error occurred",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closePlaceOrder()}>
      <SheetContent side="right" className="w-full sm:w-[500px] flex flex-col">
        <SheetHeader>
          <SheetTitle>Place New Order</SheetTitle>
          <SheetDescription>
            Create a new production order for your products
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1 pr-4">
          {role !== "customer" ? (
            <div className="flex flex-col items-center justify-center p-8 text-center">
              <ShoppingCart className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                The order placement feature is only available for customer accounts.
              </p>
            </div>
          ) : (
          <form onSubmit={(e) => handleSubmitOrder(e, false)} className="space-y-6 py-4">
            {/* Product Selection */}
            <div className="space-y-4">
              <h3 className="font-semibold text-sm">Product Selection</h3>
              
              <div className="space-y-2">
                <Label htmlFor="product">Product</Label>
                <Select
                  value={selectedProductId}
                  onValueChange={setSelectedProductId}
                  disabled={isLoadingProducts}
                >
                  <SelectTrigger id="product">
                    <SelectValue placeholder={isLoadingProducts ? "Loading products..." : "Select a product"} />
                  </SelectTrigger>
                  <SelectContent>
                    {products.length === 0 && !isLoadingProducts ? (
                      <div className="p-2 text-sm text-muted-foreground">No products found</div>
                    ) : (
                      products.map((product) => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.product_name} - {product.category}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {!isLoadingProducts && (
                  <p className="text-xs text-muted-foreground">
                    {products.length} product{products.length !== 1 ? 's' : ''} available
                  </p>
                )}
              </div>

              {/* Quantity */}
              <div className="space-y-2">
                <Label htmlFor="quantity">Quantity (units)</Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(Math.max(100, quantity - 50))}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input
                    id="quantity"
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 100)}
                    className="text-center text-lg font-semibold"
                    min="100"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(quantity + 50)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Minimum order: 100 units</p>
              </div>

              {/* Delivery Date */}
              <div className="space-y-2">
                <Label htmlFor="delivery">Preferred Delivery Date</Label>
                <Input
                  id="delivery"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </div>
            </div>

            {/* Special Instructions */}
            <div className="space-y-4">
              <h3 className="font-semibold text-sm">Special Instructions</h3>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  placeholder="Add any special requirements, custom formulations, or specific instructions for production..."
                  rows={4}
                  value={specialNotes}
                  onChange={(e) => setSpecialNotes(e.target.value)}
                  className="resize-none"
                />
              </div>
            </div>
          </form>
          )}
        </ScrollArea>

        {/* Footer Actions - Only show for customers */}
        {role === "customer" && (
        <div className="flex gap-2 border-t pt-4">
          <Button
            type="submit"
            className="flex-1 gap-2"
            disabled={isSubmitting || isLoadingProducts}
            onClick={(e) => handleSubmitOrder(e as any)}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <ShoppingCart className="h-4 w-4" />
                Submit
              </>
            )}
          </Button>
        </div>
        )}
      </SheetContent>
    </Sheet>
  );
}