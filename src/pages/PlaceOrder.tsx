import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ShoppingCart, Plus, Minus, Package, Loader2 } from "lucide-react";
import { getAllProducts, Product, filterProductsByUserNotionId } from "@/lib/product-management";
import { createOrder } from "@/lib/order-management";
import { useAuth } from "@/contexts/AuthContext";

export default function PlaceOrder() {
  const { userProfile, loading: authLoading } = useAuth();
  const [quantity, setQuantity] = useState(100);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [specialNotes, setSpecialNotes] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);

  // Load products from database when auth is loaded
  useEffect(() => {
    if (!authLoading) {
      loadProducts();
    }
  }, [authLoading]);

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
      console.error("Error loading products:", error);
      toast.error("Failed to load products", {
        description: error instanceof Error ? error.message : "Unknown error occurred",
      });
    } finally {
      setIsLoadingProducts(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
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
      setIsLoading(true);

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

      // Reset form
      setSelectedProductId("");
      setQuantity(100);
      setDeliveryDate("");
      setSpecialNotes("");
    } catch (error) {
      toast.error("Failed to submit order", {
        description: error instanceof Error ? error.message : "Unknown error occurred",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Place New Order</h1>
        <p className="text-muted-foreground">Create a new production order for your products</p>
      </div>

      <form onSubmit={(e) => handleSubmit(e, false)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Product Selection
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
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

            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity (units)</Label>
              <div className="flex items-center gap-4">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setQuantity(Math.max(1, quantity - 50))}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Input
                  id="quantity"
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                  className="text-center text-xl font-semibold"
                  min="1"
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
              <p className="text-sm text-muted-foreground">Minimum order: 100 units</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="delivery">Preferred Delivery Date</Label>
              <Input
                id="delivery"
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Special Instructions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Textarea
                id="notes"
                placeholder="Add any special requirements, custom formulations, or specific instructions for production..."
                rows={4}
                value={specialNotes}
                onChange={(e) => setSpecialNotes(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-4">
          <Button
            type="submit"
            className="flex-1 gap-2"
            disabled={isLoading || isLoadingProducts}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <ShoppingCart className="h-4 w-4" />
                Submit Order
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
