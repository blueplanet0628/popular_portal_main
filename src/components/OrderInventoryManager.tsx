import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { X, Plus, Package, AlertCircle, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  getOrderInventoryRequirements,
  addOrderInventoryRequirement,
  deleteOrderInventoryRequirement,
  getAllInventoryItems,
  verifyOrderInventory,
  formatMissingComponents,
  type OrderInventoryRequirement,
  type InventoryItem,
} from "@/lib/order-inventory-requirements";
import { updateMissingComponents, updateOrderStatus, getOrderWithShippingById } from "@/lib/order-management";

interface OrderInventoryManagerProps {
  orderId: string;
  orderCode: string;
  orderQuantity: number;
  currentStatus: string;
  onUpdate?: () => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function OrderInventoryManager({
  orderId,
  orderCode,
  orderQuantity,
  currentStatus,
  onUpdate,
  isOpen: externalIsOpen,
  onOpenChange: externalOnOpenChange,
}: OrderInventoryManagerProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = externalIsOpen !== undefined ? externalIsOpen : internalOpen;
  const setOpen = (value: boolean) => {
    if (externalIsOpen !== undefined) {
      externalOnOpenChange?.(value);
    } else {
      setInternalOpen(value);
    }
  };
  const [requirements, setRequirements] = useState<OrderInventoryRequirement[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [selectedPackagingId, setSelectedPackagingId] = useState<string>("");
  const [selectedIngredientId, setSelectedIngredientId] = useState<string>("");
  const [ingredientQuantity, setIngredientQuantity] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [brandName, setBrandName] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, orderId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [reqs, items, orderDetails] = await Promise.all([
        getOrderInventoryRequirements(orderId),
        getAllInventoryItems(),
        getOrderWithShippingById(orderId),
      ]);
      setRequirements(reqs);
      setInventoryItems(items);
      setBrandName(orderDetails?.company_name || null);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to load data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddPackaging = async () => {
    if (!selectedPackagingId) {
      toast({
        title: "Error",
        description: "Please select a packaging item",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      const selectedItem = inventoryItems.find((item) => item.id === selectedPackagingId);
      if (!selectedItem) {
        throw new Error("Selected packaging item not found");
      }

      // For packaging, quantity is automatically calculated as order quantity
      await addOrderInventoryRequirement({
        order_id: orderId,
        inventory_type: "packaging",
        inventory_id: selectedItem.id,
        inventory_name: selectedItem.name,
        required_quantity: orderQuantity,
        unit: selectedItem.unit,
      });

      toast({
        title: "Success",
        description: "Packaging requirement added",
      });

      setSelectedPackagingId("");
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to add packaging",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddIngredient = async () => {
    if (!selectedIngredientId || !ingredientQuantity) {
      toast({
        title: "Error",
        description: "Please select an ingredient and enter quantity",
        variant: "destructive",
      });
      return;
    }

    const quantityNum = parseFloat(ingredientQuantity);
    if (isNaN(quantityNum) || quantityNum <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid quantity greater than 0",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      const selectedItem = inventoryItems.find((item) => item.id === selectedIngredientId);
      if (!selectedItem) {
        throw new Error("Selected ingredient not found");
      }

      await addOrderInventoryRequirement({
        order_id: orderId,
        inventory_type: "ingredient",
        inventory_id: selectedItem.id,
        inventory_name: selectedItem.name,
        required_quantity: quantityNum,
        unit: selectedItem.unit,
      });

      toast({
        title: "Success",
        description: "Ingredient requirement added",
      });

      setSelectedIngredientId("");
      setIngredientQuantity("");
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to add ingredient",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveRequirement = async (requirementId: string) => {
    try {
      setLoading(true);
      await deleteOrderInventoryRequirement(requirementId);
      toast({
        title: "Success",
        description: "Inventory requirement removed",
      });
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to remove requirement",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    try {
      setVerifying(true);
      const missingItems = await verifyOrderInventory(orderId);

      if (missingItems.length === 0) {
        // No missing components - update order to approved
        await updateMissingComponents(orderId, []);
        await updateOrderStatus(orderId, "pending");
        
        toast({
          title: "Verification Complete",
          description: "All inventory is available. Order moved to Approved status.",
        });
      } else {
        // Has missing components - update the missing_components field
        const missingComponentsArray = formatMissingComponents(missingItems);
        await updateMissingComponents(orderId, missingComponentsArray);
        
        toast({
          title: "Missing Components Found",
          description: `${missingItems.length} item(s) are insufficient. Check the Missing Components column.`,
          variant: "destructive",
        });
      }

      setOpen(false);
      if (onUpdate) {
        onUpdate();
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to verify inventory",
        variant: "destructive",
      });
    } finally {
      setVerifying(false);
    }
  };

  const availablePackaging = inventoryItems.filter(
    (item) => 
      item.type === "packaging" && 
      !requirements.some((req) => req.inventory_id === item.id) &&
      (!brandName || item.customer === brandName)
  );

  const availableIngredients = inventoryItems.filter(
    (item) => 
      item.type === "ingredient" && 
      !requirements.some((req) => req.inventory_id === item.id) &&
      (!brandName || item.customer === brandName)
  );

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Package className="h-4 w-4" />
          Manage Inventory
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Manage Order Inventory Requirements</DialogTitle>
          <DialogDescription>
            Order: {orderCode}
            <br />
            Add required inventory items and verify stock availability.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Add Packaging */}
          <div className="space-y-3 p-4 border rounded-lg bg-muted/20">
            <Label className="text-base font-semibold">Add Packaging</Label>
            <div className="text-xs text-muted-foreground mb-2">
              Quantity will be automatically set to {orderQuantity} units (1 per order quantity)
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Select
                value={selectedPackagingId}
                onValueChange={setSelectedPackagingId}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select packaging..." />
                </SelectTrigger>
                <SelectContent>
                  {availablePackaging.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                      {item.description && ` - ${item.description}`} - Stock: {item.currentStock} {item.unit}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="icon"
                onClick={handleAddPackaging}
                disabled={loading || !selectedPackagingId}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Add Ingredient */}
          <div className="space-y-3 p-4 border rounded-lg bg-muted/20">
            <Label className="text-base font-semibold">Add Ingredient</Label>
            <div className="grid grid-cols-[1fr_auto_auto] gap-2">
              <Select
                value={selectedIngredientId}
                onValueChange={setSelectedIngredientId}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select ingredient..." />
                </SelectTrigger>
                <SelectContent>
                  {availableIngredients.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name} - Stock: {item.currentStock} {item.unit}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="number"
                placeholder="Qty"
                value={ingredientQuantity}
                onChange={(e) => setIngredientQuantity(e.target.value)}
                className="w-24"
                disabled={loading}
                min="0"
                step="0.01"
              />
              <Button
                type="button"
                size="icon"
                onClick={handleAddIngredient}
                disabled={loading || !selectedIngredientId || !ingredientQuantity}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* List of requirements */}
          <div className="space-y-2">
            <Label className="text-base font-semibold">
              Required Inventory ({requirements.length})
            </Label>
            {loading && requirements.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Loading...
              </div>
            ) : requirements.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm border rounded-lg bg-muted/20">
                No inventory requirements added yet. Add items above to get started.
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {requirements.map((req) => {
                  const item = inventoryItems.find((i) => i.id === req.inventory_id);
                  const currentStock = item?.currentStock || 0;
                  const isSufficient = currentStock >= req.required_quantity;

                  return (
                    <div
                      key={req.id}
                      className={`flex items-center justify-between p-3 border rounded-lg ${
                        isSufficient
                          ? "bg-green-50 border-green-200"
                          : "bg-red-50 border-red-200"
                      }`}
                    >
                      <div className="flex items-center gap-3 flex-1">
                        {isSufficient ? (
                          <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0" />
                        )}
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{req.inventory_name}</span>
                            <Badge variant="outline" className="text-xs">
                              {req.inventory_type}
                            </Badge>
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            Required: {req.required_quantity} {req.unit} | Available:{" "}
                            {currentStock} {req.unit}
                            {!isSufficient && (
                              <span className="text-red-600 font-medium ml-2">
                                (Short by {req.required_quantity - currentStock} {req.unit})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => handleRemoveRequirement(req.id)}
                        disabled={loading}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={loading || verifying}
            className="w-full sm:w-auto"
          >
            Close
          </Button>
          <Button
            onClick={handleVerify}
            disabled={loading || verifying || requirements.length === 0}
            className="w-full sm:w-auto"
          >
            {verifying ? "Verifying..." : "Verify & Update Status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}