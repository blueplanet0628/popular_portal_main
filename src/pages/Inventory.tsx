import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Package, AlertTriangle, Search, Download, Plus, RefreshCw, ChevronLeft, ChevronRight, Filter } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  getAllPackaging,
  getAllIngredients,
  searchPackaging,
  searchIngredients,
  updatePackaging,
  updateIngredient,
  deletePackaging,
  deleteIngredient,
  getPackagingStockStatus,
  getIngredientStockStatus,
  formatDate,
  resolveSupplierNames,
  getSuppliersForDropdown,
  type Packaging,
  type Ingredient,
  type Supplier,
} from "@/lib/inventory-management";
import { getClients } from "@/lib/product-management";

type ClientOption = {
  notion_id: string;
  brand_name: string;
  email: string;
};

export default function Inventory() {
  const [searchQuery, setSearchQuery] = useState("");
  const [packagingItems, setPackagingItems] = useState<Packaging[]>([]);
  const [ingredientItems, setIngredientItems] = useState<Ingredient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("packaging");
  const [packagingPage, setPackagingPage] = useState(1);
  const [ingredientPage, setIngredientPage] = useState(1);
  const [showAlertsOnly, setShowAlertsOnly] = useState(false);
  
  // Supplier name resolution state
  const [resolvedSuppliers, setResolvedSuppliers] = useState<Map<string, string>>(new Map());
  
  // Update Stock Dialog State
  const [updateStockDialog, setUpdateStockDialog] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Packaging | Ingredient | null>(null);
  const [itemType, setItemType] = useState<'packaging' | 'ingredient'>('packaging');
  const [stockValue, setStockValue] = useState("");
  const [boxesValue, setBoxesValue] = useState("");
  const [quantityAvailableValue, setQuantityAvailableValue] = useState("");
  const [remainingStockValue, setRemainingStockValue] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  
  // Add Item Dialog State
  const [addItemDialog, setAddItemDialog] = useState(false);
  const [newItemType, setNewItemType] = useState<'packaging' | 'ingredient'>('packaging');
  const [newItemData, setNewItemData] = useState<Record<string, string>>({});
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [deletingItem, setDeletingItem] = useState<{ id: string; type: 'packaging' | 'ingredient' } | null>(null);
  const [lastModifiedField, setLastModifiedField] = useState<'stock' | 'boxes' | null>(null);
  
  // Dropdown data
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isLoadingDropdowns, setIsLoadingDropdowns] = useState(false);
  
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const ITEMS_PER_PAGE = isMobile ? 1 : 5;

  // Load data on mount
  useEffect(() => {
    loadInventoryData();
    loadDropdownData();
  }, []);

  const loadInventoryData = async () => {
    setIsLoading(true);
    try {
      const [packaging, ingredients] = await Promise.all([
        getAllPackaging(),
        getAllIngredients(),
      ]);
      setPackagingItems(packaging);
      setIngredientItems(ingredients);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to load inventory data",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadDropdownData = async () => {
    setIsLoadingDropdowns(true);
    try {
      const [clientsList, suppliersList] = await Promise.all([
        getClients(),
        getSuppliersForDropdown(),
      ]);
      setClients(clientsList);
      setSuppliers(suppliersList);
    } catch (error) {
      console.error("Failed to load dropdown data:", error);
    } finally {
      setIsLoadingDropdowns(false);
    }
  };

  // Handle search
  useEffect(() => {
    const performSearch = async () => {
      if (!searchQuery.trim()) {
        loadInventoryData();
        return;
      }

      setIsLoading(true);
      try {
        const [packaging, ingredients] = await Promise.all([
          searchPackaging(searchQuery),
          searchIngredients(searchQuery),
        ]);
        setPackagingItems(packaging);
        setIngredientItems(ingredients);
        setPackagingPage(1);
        setIngredientPage(1);
      } catch (error) {
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to search inventory",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    const debounceTimer = setTimeout(performSearch, 300);
    return () => clearTimeout(debounceTimer);
  }, [searchQuery]);

  // Resolve supplier names when inventory items change
  useEffect(() => {
    const resolveSuppliers = async () => {
      const suppliers = new Map<string, string>();
      
      const allItems = [...packagingItems, ...ingredientItems];
      const uniqueSupplierStrings = new Set<string>();
      
      allItems.forEach(item => {
        const supplierStr = item.suppliers;
        if (supplierStr) {
          uniqueSupplierStrings.add(supplierStr);
        }
      });

      for (const supplierStr of uniqueSupplierStrings) {
        if (!suppliers.has(supplierStr)) {
          const resolvedName = await resolveSupplierNames(supplierStr);
          suppliers.set(supplierStr, resolvedName);
        }
      }

      setResolvedSuppliers(suppliers);
    };

    if (packagingItems.length > 0 || ingredientItems.length > 0) {
      resolveSuppliers();
    }
  }, [packagingItems, ingredientItems]);

  const getStatusBadge = (status: 'critical' | 'low' | 'good') => {
    switch (status) {
      case "critical":
        return <Badge variant="outline" className="bg-status-missing/10 text-status-missing border-status-missing/20">Critical</Badge>;
      case "low":
        return <Badge variant="outline" className="bg-status-pending/10 text-status-pending border-status-pending/20">Low Stock</Badge>;
      case "good":
        return <Badge variant="outline" className="bg-status-completed/10 text-status-completed border-status-completed/20">Good</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  // Pagination helpers
  const getPaginatedItems = <T,>(items: T[], page: number): T[] => {
    const startIndex = (page - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return items.slice(startIndex, endIndex);
  };

  const getTotalPages = (totalItems: number): number => {
    return Math.ceil(totalItems / ITEMS_PER_PAGE);
  };

  // Update Stock handlers
  const openUpdateStockDialog = (item: Packaging | Ingredient, type: 'packaging' | 'ingredient') => {
    setSelectedItem(item);
    setItemType(type);
    
    if (type === 'packaging') {
      const packagingItem = item as Packaging;
      setStockValue(packagingItem.stock?.toString() || "");
      setBoxesValue(packagingItem.boxes?.toString() || "");
      setQuantityAvailableValue("");
      setRemainingStockValue("");
    } else {
      const ingredientItem = item as Ingredient;
      const quantityValue = ingredientItem.quantity_available_oz ?? ingredientItem.remaining_stock;
      const remainingValue = ingredientItem.remaining_stock ?? ingredientItem.quantity_available_oz;
      setQuantityAvailableValue(quantityValue?.toString() || "");
      setRemainingStockValue(remainingValue?.toString() || "");
      setStockValue("");
      setBoxesValue("");
    }
    
    setUpdateStockDialog(true);
  };

  const handleUpdateStock = async () => {
    if (!selectedItem) return;

    setIsUpdating(true);
    try {
      if (itemType === 'packaging') {
        const packagingItem = selectedItem as Packaging;
        const updated = await updatePackaging(packagingItem.id, {
          stock: stockValue ? parseInt(stockValue) : null,
          boxes: boxesValue ? parseInt(boxesValue) : null,
        });
        setPackagingItems(prev => prev.map(item => item.id === updated.id ? updated : item));
        toast({
          title: "Success",
          description: "Packaging stock updated successfully",
        });
      } else {
        const ingredientItem = selectedItem as Ingredient;
        const parsedQuantity = quantityAvailableValue !== "" ? parseFloat(quantityAvailableValue) : null;
        const parsedRemaining = remainingStockValue !== "" ? parseFloat(remainingStockValue) : null;
        const synchronizedValue = parsedQuantity ?? parsedRemaining ?? null;
        const updated = await updateIngredient(ingredientItem.id, {
          quantity_available_oz: synchronizedValue,
          remaining_stock: synchronizedValue,
        });
        setIngredientItems(prev => prev.map(item => item.id === updated.id ? updated : item));
        toast({
          title: "Success",
          description: "Ingredient stock updated successfully",
        });
      }
      
      setUpdateStockDialog(false);
      await loadInventoryData();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update stock",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    try {
      const allItems = activeTab === 'packaging' ? packagingItems : ingredientItems;
      
      if (allItems.length === 0) {
        toast({
          title: "No Data",
          description: "There are no items to export",
          variant: "destructive",
        });
        return;
      }

      // Prepare headers
      const headers = activeTab === 'packaging' 
        ? ['Name', 'Stock', 'Boxes', 'Qty/Box', 'Total', 'Supplier', 'Customer', 'Lot Number', 'Received', 'Description']
        : ['Name', 'INCI', 'Remaining Stock (oz)', 'Available (oz)', 'Supplier', 'Customer', 'Lot Number', 'Status'];

      // Prepare data rows
      const rows = allItems.map(item => {
        if (activeTab === 'packaging') {
          const pkg = item as Packaging;
          return [
            pkg.packaging,
            pkg.stock ?? '',
            pkg.boxes ?? '',
            pkg.qty_per_box ?? '',
            pkg.total ?? '',
            resolvedSuppliers.get(pkg.suppliers || '') || '',
            pkg.customer || '',
            pkg.lot_number || '',
            formatDate(pkg.received),
            pkg.description || '',
          ];
        } else {
          const ing = item as Ingredient;
          return [
            ing.ingredient,
            ing.inci || '',
            ing.remaining_stock ?? '',
            ing.quantity_available_oz ?? '',
            resolvedSuppliers.get(ing.suppliers || '') || '',
            ing.customer || '',
            ing.lot_number || '',
            ing.status || '',
          ];
        }
      });

      // Create CSV content
      const csvContent = [
        headers.map(h => `"${h}"`).join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(',')),
      ].join('\n');

      // Create blob and download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      
      link.setAttribute('href', url);
      link.setAttribute('download', `inventory-${activeTab}-${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "Success",
        description: `Exported ${allItems.length} ${activeTab} items to CSV`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to export CSV",
        variant: "destructive",
      });
    }
  };

  // Add Item handlers
  const handleQtyPerBoxChange = (value: string) => {
    const sanitized = value.replace(/[^0-9]/g, '');
    if (sanitized === '' || parseInt(sanitized) >= 1) {
      setNewItemData({ ...newItemData, qty_per_box: sanitized });
    }
  };

  const handleStockChange = (value: string) => {
    const numValue = parseInt(value) || 0;
    const qtyPerBox = parseInt(newItemData.qty_per_box) || 0;
    
    setNewItemData((prev) => {
      const updated = { ...prev, stock: value };
      if (value !== '' && qtyPerBox > 0) {
        updated.boxes = Math.floor(numValue / qtyPerBox).toString();
      }
      return updated;
    });
    setLastModifiedField('stock');
  };

  const handleBoxesChange = (value: string) => {
    const numValue = parseInt(value) || 0;
    const qtyPerBox = parseInt(newItemData.qty_per_box) || 0;
    
    setNewItemData((prev) => {
      const updated = { ...prev, boxes: value };
      if (value !== '' && qtyPerBox > 0) {
        updated.stock = (numValue * qtyPerBox).toString();
      }
      return updated;
    });
    setLastModifiedField('boxes');
  };

  const openAddItemDialog = () => {
    setNewItemType('packaging');
    setNewItemData({});
    setLastModifiedField(null);
    setAddItemDialog(true);
  };

  const handleAddItem = async () => {
    try {
      setIsAddingItem(true);
      
      if (newItemType === 'packaging') {
        const qtyPerBox = parseInt(newItemData.qty_per_box);
        
        if (!newItemData.qty_per_box || isNaN(qtyPerBox) || qtyPerBox < 1) {
          toast({
            title: "Validation Error",
            description: "Qty/Box is required and must be at least 1",
            variant: "destructive",
          });
          setIsAddingItem(false);
          return;
        }

        const hasStock = newItemData.stock && parseInt(newItemData.stock) > 0;
        if (hasStock && !newItemData.lot_number) {
          toast({
            title: "Validation Error",
            description: "Lot Number is required when adding stock",
            variant: "destructive",
          });
          setIsAddingItem(false);
          return;
        }

        const { createPackaging } = await import('@/lib/inventory-management');
        await createPackaging({
          packaging: newItemData.name || '',
          description: newItemData.description,
          stock: newItemData.stock ? parseInt(newItemData.stock) : undefined,
          boxes: newItemData.boxes ? parseInt(newItemData.boxes) : undefined,
          qty_per_box: qtyPerBox,
          suppliers: newItemData.suppliers,
          customer: newItemData.customer,
          lot_number: newItemData.lot_number,
        });
        toast({
          title: "Success",
          description: "Packaging item added successfully",
        });
      } else {
        if (!newItemData.lot_number) {
          toast({
            title: "Validation Error",
            description: "Lot Number is required for ingredients",
            variant: "destructive",
          });
          setIsAddingItem(false);
          return;
        }

        const { createIngredient } = await import('@/lib/inventory-management');
        const availableOz = newItemData.quantity_available_oz ? parseFloat(newItemData.quantity_available_oz) : undefined;
        await createIngredient({
          ingredient: newItemData.name || '',
          inci: newItemData.inci,
          quantity_available_oz: availableOz,
          remaining_stock: availableOz,
          suppliers: newItemData.suppliers,
          customer: newItemData.customer,
          lot_number: newItemData.lot_number,
        });
        toast({
          title: "Success",
          description: "Ingredient item added successfully",
        });
      }

      setAddItemDialog(false);
      loadInventoryData();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to add item",
        variant: "destructive",
      });
    } finally {
      setIsAddingItem(false);
    }
  };

  const handleDeleteItem = async (item: Packaging | Ingredient, type: 'packaging' | 'ingredient') => {
    const itemName = type === 'packaging' ? (item as Packaging).packaging : (item as Ingredient).ingredient;
    const confirmed = confirm(`Delete ${type === 'packaging' ? 'packaging' : 'ingredient'} "${itemName}"? This cannot be undone.`);
    if (!confirmed) return;

    setDeletingItem({ id: item.id, type });
    try {
      if (type === 'packaging') {
        await deletePackaging(item.id);
        setPackagingItems(prev => prev.filter(pkg => pkg.id !== item.id));
      } else {
        await deleteIngredient(item.id);
        setIngredientItems(prev => prev.filter(ing => ing.id !== item.id));
      }
      toast({
        title: "Deleted",
        description: `${itemName} removed from inventory`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete item",
        variant: "destructive",
      });
    } finally {
      setDeletingItem(null);
    }
  };

  // Calculate stats
  const packagingLowCount = packagingItems.filter(item => getPackagingStockStatus(item) === 'low').length;
  const ingredientCriticalCount = ingredientItems.filter(item => getIngredientStockStatus(item) === 'critical').length;
  const totalItems = packagingItems.length + ingredientItems.length;

  // Filter items based on alert status
  const filteredPackagingItems = showAlertsOnly 
    ? packagingItems.filter(item => getPackagingStockStatus(item) === 'low')
    : packagingItems;
  
  const filteredIngredientItems = showAlertsOnly
    ? ingredientItems.filter(item => getIngredientStockStatus(item) === 'critical')
    : ingredientItems;

  // Paginated items
  const paginatedPackaging = getPaginatedItems(filteredPackagingItems, packagingPage);
  const paginatedIngredients = getPaginatedItems(filteredIngredientItems, ingredientPage);
  const packagingTotalPages = getTotalPages(filteredPackagingItems.length);
  const ingredientTotalPages = getTotalPages(filteredIngredientItems.length);

  return (
    <div className="space-y-6 p-2 sm:p-4 md:p-6 w-full max-w-full overflow-x-hidden">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 break-words">Inventory Management</h1>
          <p className="text-sm sm:text-base text-muted-foreground">Track and manage all production components</p>
        </div>
        <div className="flex flex-col xs:flex-row gap-2 w-full lg:w-auto">
          <div className="flex gap-2 flex-1 xs:flex-none">
            <Button 
              variant="outline" 
              className="gap-2 flex-1 xs:flex-none text-xs sm:text-sm h-9 sm:h-10"
              onClick={loadInventoryData}
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="hidden xs:inline">Refresh</span>
              <span className="xs:hidden">Refresh</span>
            </Button>
            <Button 
              variant="outline" 
              className="gap-2 flex-1 xs:flex-none text-xs sm:text-sm h-9 sm:h-10"
              onClick={handleExportCSV}
            >
              <Download className="h-4 w-4" />
              <span className="hidden xs:inline">Export</span>
              <span className="xs:hidden">Export</span>
            </Button>
          </div>
          <Button 
            className="gap-2 flex-1 xs:flex-none text-xs sm:text-sm h-9 sm:h-10"
            onClick={openAddItemDialog}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden xs:inline">Add Item</span>
            <span className="xs:hidden">Add</span>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="p-3 sm:p-4 md:p-6">
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm text-muted-foreground mb-1 truncate">Total Items</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold">{totalItems}</p>
              </div>
              <Package className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-primary flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:p-4 md:p-6">
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm text-muted-foreground mb-1 truncate">Packaging</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold">{packagingItems.length}</p>
              </div>
              <Package className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-blue-500 flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:p-4 md:p-6">
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm text-muted-foreground mb-1 truncate">Ingredients</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold">{ingredientItems.length}</p>
              </div>
              <Package className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-green-500 flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:p-4 md:p-6">
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm text-muted-foreground mb-1 truncate">Alerts</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold">{packagingLowCount + ingredientCriticalCount}</p>
              </div>
              <AlertTriangle className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-status-missing flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filter */}
      <Card>
        <CardContent className="p-3 sm:p-4 md:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
            <div className="relative w-full flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search inventory by name, customer, supplier..."
                className="pl-10 text-xs sm:text-sm h-9 sm:h-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Button
              variant={showAlertsOnly ? "default" : "outline"}
              className="gap-2 whitespace-nowrap text-xs sm:text-sm w-full sm:w-auto h-9 sm:h-10 flex-shrink-0"
              onClick={() => {
                setShowAlertsOnly(!showAlertsOnly);
                setPackagingPage(1);
                setIngredientPage(1);
              }}
            >
              <AlertTriangle className="h-4 w-4" />
              <span className="hidden xs:inline">{showAlertsOnly ? "Show All" : "Alerts Only"}</span>
              <span className="xs:hidden">{showAlertsOnly ? "All" : "Alerts"}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Inventory Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 h-auto p-1">
          <TabsTrigger value="packaging" className="text-xs sm:text-sm h-auto py-2 px-3 flex flex-col sm:flex-row items-center gap-1 sm:gap-2">
            <div className="flex items-center gap-1 sm:gap-2">
              <span className="hidden sm:inline">Packaging</span>
              <span className="sm:hidden">Pkg</span>
              <span className="text-muted-foreground">({filteredPackagingItems.length})</span>
            </div>
            {showAlertsOnly && packagingLowCount > 0 && (
              <Badge variant="outline" className="bg-status-pending/10 text-status-pending border-status-pending/20 text-xs px-1.5 py-0.5">
                {packagingLowCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="ingredients" className="text-xs sm:text-sm h-auto py-2 px-3 flex flex-col sm:flex-row items-center gap-1 sm:gap-2">
            <div className="flex items-center gap-1 sm:gap-2">
              <span className="hidden sm:inline">Ingredients</span>
              <span className="sm:hidden">Ing</span>
              <span className="text-muted-foreground">({filteredIngredientItems.length})</span>
            </div>
            {showAlertsOnly && ingredientCriticalCount > 0 && (
              <Badge variant="outline" className="bg-status-missing/10 text-status-missing border-status-missing/20 text-xs px-1.5 py-0.5">
                {ingredientCriticalCount}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Packaging Tab */}
        <TabsContent value="packaging" className="space-y-3 sm:space-y-4">
          <Card>
            <CardHeader className="p-3 sm:p-4 md:p-6">
              <CardTitle className="text-lg sm:text-xl">Packaging Items</CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 md:p-6">
              {isLoading ? (
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              ) : filteredPackagingItems.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {showAlertsOnly ? "No packaging items with low stock alerts" : "No packaging items found"}
                </div>
              ) : (
                <>
                  <div className="space-y-3 sm:space-y-4">
                    {paginatedPackaging.map((item) => {
                      const status = getPackagingStockStatus(item);
                      return (
                        <div key={item.id} className="border rounded-lg p-3 sm:p-4 hover:bg-muted/30 transition-colors w-full max-w-full overflow-x-hidden">
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-3">
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold text-base sm:text-lg break-words leading-tight">{item.packaging}</h3>
                              {item.description && (
                                <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-2 break-words">{item.description}</p>
                              )}
                            </div>
                            {status === 'low' && <div className="flex-shrink-0 mt-2 sm:mt-0">{getStatusBadge(status)}</div>}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 text-xs sm:text-sm">
                            <div className="min-w-0 col-span-2 sm:col-span-1">
                              <p className="text-muted-foreground mb-1">Current Stock</p>
                              <p className="font-medium text-base sm:text-lg break-words">{item.stock ?? 'N/A'} units</p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-muted-foreground mb-1">Boxes</p>
                              <p className="font-medium break-words">{item.boxes ?? 'N/A'}</p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-muted-foreground mb-1">Qty/Box</p>
                              <p className="font-medium break-words">{item.qty_per_box ?? 'N/A'}</p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-muted-foreground mb-1">Total</p>
                              <p className="font-medium break-words">{item.total ?? 'N/A'}</p>
                            </div>
                            <div className="min-w-0 col-span-2 sm:col-span-1">
                              <p className="text-muted-foreground mb-1">Supplier</p>
                              <p className="font-medium break-words truncate" title={resolvedSuppliers.get(item.suppliers || '') || 'N/A'}>
                                {resolvedSuppliers.get(item.suppliers || '') || 'N/A'}
                              </p>
                            </div>
                            <div className="min-w-0 col-span-2 sm:col-span-1">
                              <p className="text-muted-foreground mb-1">Customer</p>
                              <p className="font-medium break-words truncate" title={item.customer || 'N/A'}>
                                {item.customer || 'N/A'}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-muted-foreground mb-1">Lot Number</p>
                              <p className="font-medium break-words truncate" title={item.lot_number || 'N/A'}>
                                {item.lot_number || 'N/A'}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-muted-foreground mb-1">Received</p>
                              <p className="font-medium break-words">{formatDate(item.received)}</p>
                            </div>
                          </div>

                          {status === 'low' && (
                            <div className="mt-3 p-2 sm:p-3 bg-status-pending/10 border border-status-pending/20 rounded-md flex items-start sm:items-center gap-2">
                              <AlertTriangle className="h-4 w-4 text-status-pending flex-shrink-0 mt-0.5 sm:mt-0" />
                              <span className="text-xs sm:text-sm text-status-pending font-medium">
                                Warning: Stock ({item.stock}) is below Qty/Box ({item.qty_per_box})
                              </span>
                            </div>
                          )}

                          <div className="flex gap-2 mt-3 sm:mt-4">
                            <Button 
                              variant="outline" 
                              size="sm"
                              className="text-xs sm:text-sm"
                              onClick={() => openUpdateStockDialog(item, 'packaging')}
                            >
                              Update Stock
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="text-xs sm:text-sm"
                              onClick={() => handleDeleteItem(item, 'packaging')}
                              disabled={deletingItem?.id === item.id && deletingItem.type === 'packaging'}
                            >
                              {deletingItem?.id === item.id && deletingItem.type === 'packaging' ? 'Deleting...' : 'Delete'}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination */}
                  {packagingTotalPages > 1 && (
                    <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="text-xs sm:text-sm text-muted-foreground order-2 sm:order-1 text-center sm:text-left">
                        Showing {((packagingPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(packagingPage * ITEMS_PER_PAGE, packagingItems.length)} of {packagingItems.length} items
                      </div>
                      <div className="flex items-center justify-center gap-1 sm:gap-2 overflow-x-auto pb-2 sm:pb-0 order-1 sm:order-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs sm:text-sm flex-shrink-0 h-8 sm:h-9 px-2 sm:px-3"
                          onClick={() => setPackagingPage(p => Math.max(1, p - 1))}
                          disabled={packagingPage === 1}
                        >
                          <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4" />
                          <span className="hidden sm:inline ml-1">Previous</span>
                        </Button>
                        <div className="flex items-center gap-1 mx-1 max-w-xs overflow-x-auto">
                          {Array.from({ length: Math.min(packagingTotalPages, 5) }, (_, i) => {
                            const page = packagingPage <= 3 ? i + 1 : packagingPage >= packagingTotalPages - 2 ? packagingTotalPages - 4 + i : packagingPage - 2 + i;
                            if (page < 1 || page > packagingTotalPages) return null;
                            return (
                              <Button
                                key={page}
                                variant={page === packagingPage ? "default" : "outline"}
                                size="sm"
                                onClick={() => setPackagingPage(page)}
                                className="w-7 h-7 sm:w-8 sm:h-8 p-0 text-xs flex-shrink-0"
                              >
                                {page}
                              </Button>
                            );
                          })}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs sm:text-sm flex-shrink-0 h-8 sm:h-9 px-2 sm:px-3"
                          onClick={() => setPackagingPage(p => Math.min(packagingTotalPages, p + 1))}
                          disabled={packagingPage === packagingTotalPages}
                        >
                          <span className="hidden sm:inline mr-1">Next</span>
                          <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Ingredients Tab */}
        <TabsContent value="ingredients" className="space-y-3 sm:space-y-4">
          <Card>
            <CardHeader className="p-3 sm:p-4 md:p-6">
              <CardTitle className="text-lg sm:text-xl">Ingredient Items</CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 md:p-6">
              {isLoading ? (
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              ) : filteredIngredientItems.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {showAlertsOnly ? "No ingredients with critical stock alerts" : "No ingredients found"}
                </div>
              ) : (
                <>
                  <div className="space-y-3 sm:space-y-4">
                    {paginatedIngredients.map((item) => {
                      const status = getIngredientStockStatus(item);
                      return (
                        <div key={item.id} className="border rounded-lg p-3 sm:p-4 hover:bg-muted/30 transition-colors w-full max-w-full overflow-x-hidden">
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-3">
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold text-base sm:text-lg break-words leading-tight">{item.ingredient}</h3>
                              {item.inci && (
                                <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-2 break-words">INCI: {item.inci}</p>
                              )}
                            </div>
                            {status === 'critical' && <div className="flex-shrink-0 mt-2 sm:mt-0">{getStatusBadge(status)}</div>}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 text-xs sm:text-sm">
                            <div className="min-w-0">
                              <p className="text-muted-foreground mb-1">Available</p>
                              <p className="font-medium break-words">
                                {item.quantity_available_oz !== null ? `${item.quantity_available_oz} oz` : 'N/A'}
                              </p>
                            </div>
                            <div className="min-w-0 col-span-2 sm:col-span-1">
                              <p className="text-muted-foreground mb-1">Supplier</p>
                              <p className="font-medium break-words truncate" title={resolvedSuppliers.get(item.suppliers || '') || 'N/A'}>
                                {resolvedSuppliers.get(item.suppliers || '') || 'N/A'}
                              </p>
                            </div>
                            <div className="min-w-0 col-span-2 sm:col-span-1">
                              <p className="text-muted-foreground mb-1">Customer</p>
                              <p className="font-medium break-words truncate" title={item.customer || 'N/A'}>
                                {item.customer || 'N/A'}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-muted-foreground mb-1">Lot Number</p>
                              <p className="font-medium break-words truncate" title={item.lot_number || 'N/A'}>
                                {item.lot_number || 'N/A'}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-muted-foreground mb-1">Status</p>
                              <p className="font-medium break-words">{item.status || 'N/A'}</p>
                            </div>
                          </div>

                          {status === 'critical' && (
                            <div className="mt-3 p-2 sm:p-3 bg-status-missing/10 border border-status-missing/20 rounded-md flex items-start sm:items-center gap-2">
                              <AlertTriangle className="h-4 w-4 text-status-missing flex-shrink-0 mt-0.5 sm:mt-0" />
                              <span className="text-xs sm:text-sm text-status-missing font-medium">
                                Critical: Remaining stock is {item.remaining_stock !== null ? `${item.remaining_stock} oz` : 'depleted'}
                              </span>
                            </div>
                          )}

                          <div className="flex gap-2 mt-3 sm:mt-4">
                            <Button 
                              variant="outline" 
                              size="sm"
                              className="text-xs sm:text-sm"
                              onClick={() => openUpdateStockDialog(item, 'ingredient')}
                            >
                              Update Stock
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="text-xs sm:text-sm"
                              onClick={() => handleDeleteItem(item, 'ingredient')}
                              disabled={deletingItem?.id === item.id && deletingItem.type === 'ingredient'}
                            >
                              {deletingItem?.id === item.id && deletingItem.type === 'ingredient' ? 'Deleting...' : 'Delete'}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination */}
                  {ingredientTotalPages > 1 && (
                    <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="text-xs sm:text-sm text-muted-foreground order-2 sm:order-1 text-center sm:text-left">
                        Showing {((ingredientPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(ingredientPage * ITEMS_PER_PAGE, ingredientItems.length)} of {ingredientItems.length} items
                      </div>
                      <div className="flex items-center justify-center gap-1 sm:gap-2 overflow-x-auto pb-2 sm:pb-0 order-1 sm:order-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs sm:text-sm flex-shrink-0 h-8 sm:h-9 px-2 sm:px-3"
                          onClick={() => setIngredientPage(p => Math.max(1, p - 1))}
                          disabled={ingredientPage === 1}
                        >
                          <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4" />
                          <span className="hidden sm:inline ml-1">Previous</span>
                        </Button>
                        <div className="flex items-center gap-1 mx-1 max-w-xs overflow-x-auto">
                          {Array.from({ length: Math.min(ingredientTotalPages, 5) }, (_, i) => {
                            const page = ingredientPage <= 3 ? i + 1 : ingredientPage >= ingredientTotalPages - 2 ? ingredientTotalPages - 4 + i : ingredientPage - 2 + i;
                            if (page < 1 || page > ingredientTotalPages) return null;
                            return (
                              <Button
                                key={page}
                                variant={page === ingredientPage ? "default" : "outline"}
                                size="sm"
                                onClick={() => setIngredientPage(page)}
                                className="w-7 h-7 sm:w-8 sm:h-8 p-0 text-xs flex-shrink-0"
                              >
                                {page}
                              </Button>
                            );
                          })}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs sm:text-sm flex-shrink-0 h-8 sm:h-9 px-2 sm:px-3"
                          onClick={() => setIngredientPage(p => Math.min(ingredientTotalPages, p + 1))}
                          disabled={ingredientPage === ingredientTotalPages}
                        >
                          <span className="hidden sm:inline mr-1">Next</span>
                          <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Update Stock Dialog */}
      <Dialog open={updateStockDialog} onOpenChange={setUpdateStockDialog}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl">Update Stock</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm break-words">
              Update stock values for {selectedItem && (itemType === 'packaging' ? (selectedItem as Packaging).packaging : (selectedItem as Ingredient).ingredient)}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {itemType === 'packaging' ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="stock" className="text-xs sm:text-sm font-medium">Current Stock (units)</Label>
                  <Input
                    id="stock"
                    type="number"
                    value={stockValue}
                    onChange={(e) => setStockValue(e.target.value)}
                    placeholder="Enter stock quantity"
                    className="text-xs sm:text-sm h-9 sm:h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="boxes" className="text-xs sm:text-sm font-medium">Boxes</Label>
                  <Input
                    id="boxes"
                    type="number"
                    value={boxesValue}
                    onChange={(e) => setBoxesValue(e.target.value)}
                    placeholder="Enter number of boxes"
                    className="text-xs sm:text-sm h-9 sm:h-10"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="quantity" className="text-xs sm:text-sm font-medium">Quantity Available (oz)</Label>
                  <Input
                    id="quantity"
                    type="number"
                    step="0.01"
                    value={quantityAvailableValue}
                    onChange={(e) => setQuantityAvailableValue(e.target.value)}
                    placeholder="Enter quantity in ounces"
                    className="text-xs sm:text-sm h-9 sm:h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="remaining" className="text-xs sm:text-sm font-medium">Remaining Stock (oz)</Label>
                  <Input
                    id="remaining"
                    type="number"
                    step="0.01"
                    value={remainingStockValue}
                    onChange={(e) => setRemainingStockValue(e.target.value)}
                    placeholder="Enter remaining stock in ounces"
                    className="text-xs sm:text-sm h-9 sm:h-10"
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex gap-2 flex-col-reverse sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setUpdateStockDialog(false)}
              disabled={isUpdating}
              className="text-xs sm:text-sm w-full sm:w-auto h-9 sm:h-10"
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateStock}
              disabled={isUpdating}
              className="text-xs sm:text-sm w-full sm:w-auto h-9 sm:h-10"
            >
              {isUpdating ? "Updating..." : "Update Stock"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Item Dialog */}
      <Dialog open={addItemDialog} onOpenChange={setAddItemDialog}>
        <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl">Add New Item</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Add a new packaging or ingredient item to your inventory
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Item Type Selector */}
            <div className="space-y-2">
              <Label htmlFor="item-type" className="text-xs sm:text-sm font-medium">Item Type</Label>
              <Select value={newItemType} onValueChange={(value: string) => setNewItemType(value as 'packaging' | 'ingredient')}>
                <SelectTrigger id="item-type" className="text-xs sm:text-sm h-9 sm:h-10">
                  <SelectValue placeholder="Select item type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="packaging">Packaging</SelectItem>
                  <SelectItem value="ingredient">Ingredient</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Common Fields */}
            <div className="space-y-2">
              <Label htmlFor="name" className="text-xs sm:text-sm font-medium">
                {newItemType === 'packaging' ? 'Packaging Name' : 'Ingredient Name'}
                <span className="text-red-500 ml-1">*</span>
              </Label>
              <Input
                id="name"
                placeholder={newItemType === 'packaging' ? 'e.g., Glass Bottle 50ml' : 'e.g., Aloe Vera Extract'}
                value={newItemData.name || ''}
                onChange={(e) => setNewItemData({ ...newItemData, name: e.target.value })}
                className="text-xs sm:text-sm h-9 sm:h-10"
              />
            </div>

            {/* Packaging-specific Fields */}
            {newItemType === 'packaging' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="qty_per_box" className="text-xs sm:text-sm font-medium">
                    Qty/Box (units per box)
                    <span className="text-red-500 ml-1">*</span>
                  </Label>
                  <Input
                    id="qty_per_box"
                    type="text"
                    inputMode="numeric"
                    placeholder="1"
                    value={newItemData.qty_per_box || ''}
                    onChange={(e) => handleQtyPerBoxChange(e.target.value)}
                    className="text-xs sm:text-sm h-9 sm:h-10"
                  />
                  <p className="text-xs text-muted-foreground">Integer only, minimum 1</p>
                </div>

                <div className="bg-blue-50 dark:bg-blue-950 p-3 rounded-md border border-blue-200 dark:border-blue-800">
                  <p className="text-xs font-medium text-blue-900 dark:text-blue-100 mb-3">Stock / Boxes Calculation</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="stock" className="text-xs sm:text-sm font-medium">Stock (total units)</Label>
                      <Input
                        id="stock"
                        type="number"
                        placeholder="0"
                        value={newItemData.stock || ''}
                        onChange={(e) => handleStockChange(e.target.value)}
                        className="text-xs sm:text-sm h-9 sm:h-10"
                      />
                      <p className="text-xs text-muted-foreground">Enter total units or calculate from boxes</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="boxes" className="text-xs sm:text-sm font-medium">Boxes</Label>
                      <Input
                        id="boxes"
                        type="number"
                        placeholder="0"
                        value={newItemData.boxes || ''}
                        onChange={(e) => handleBoxesChange(e.target.value)}
                        className="text-xs sm:text-sm h-9 sm:h-10"
                      />
                      <p className="text-xs text-muted-foreground">Automatically calculated from stock and qty/box</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description" className="text-xs sm:text-sm font-medium">Description</Label>
                  <Textarea
                    id="description"
                    placeholder="Enter packaging description"
                    value={newItemData.description || ''}
                    onChange={(e) => setNewItemData({ ...newItemData, description: e.target.value })}
                    className="text-xs sm:text-sm min-h-[80px]"
                  />
                </div>
              </>
            )}

            {/* Ingredient-specific Fields */}
            {newItemType === 'ingredient' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="inci" className="text-xs sm:text-sm font-medium">INCI</Label>
                  <Input
                    id="inci"
                    placeholder="e.g., Aloe Barbadensis Leaf Extract"
                    value={newItemData.inci || ''}
                    onChange={(e) => setNewItemData({ ...newItemData, inci: e.target.value })}
                    className="text-xs sm:text-sm h-9 sm:h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="quantity_available" className="text-xs sm:text-sm font-medium">Available (oz)</Label>
                  <Input
                    id="quantity_available"
                    type="number"
                    step="0.01"
                    placeholder="0"
                    value={newItemData.quantity_available_oz || ''}
                    onChange={(e) => setNewItemData({ ...newItemData, quantity_available_oz: e.target.value })}
                    className="text-xs sm:text-sm h-9 sm:h-10"
                  />
                  <p className="text-xs text-muted-foreground">Remaining stock will be set to this value</p>
                </div>
              </>
            )}

            {/* Additional Fields (both types) */}
            <div className="space-y-2">
              <Label htmlFor="suppliers" className="text-xs sm:text-sm font-medium">Supplier(s)</Label>
              <Select value={newItemData.suppliers || ''} onValueChange={(value) => setNewItemData({ ...newItemData, suppliers: value })}>
                <SelectTrigger id="suppliers" className="text-xs sm:text-sm h-9 sm:h-10">
                  <SelectValue placeholder="Select a supplier" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((supplier) => (
                    <SelectItem key={supplier.id} value={supplier.id}>
                      {supplier.supplier_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="customer" className="text-xs sm:text-sm font-medium">Customer</Label>
                <Select value={newItemData.customer || ''} onValueChange={(value) => setNewItemData({ ...newItemData, customer: value })}>
                  <SelectTrigger id="customer" className="text-xs sm:text-sm h-9 sm:h-10">
                    <SelectValue placeholder="Select a customer" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((client) => (
                      <SelectItem key={client.notion_id} value={client.brand_name}>
                        {client.brand_name} ({client.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="lot_number" className="text-xs sm:text-sm font-medium">
                  Lot Number
                  {(newItemType === 'ingredient' || (newItemType === 'packaging' && newItemData.stock && parseInt(newItemData.stock) > 0)) && (
                    <span className="text-red-500 ml-1">*</span>
                  )}
                </Label>
                <Input
                  id="lot_number"
                  placeholder="Lot #"
                  value={newItemData.lot_number || ''}
                  onChange={(e) => setNewItemData({ ...newItemData, lot_number: e.target.value })}
                  className="text-xs sm:text-sm h-9 sm:h-10"
                />
                {newItemType === 'ingredient' && (
                  <p className="text-xs text-blue-600 dark:text-blue-400">Required for all ingredients</p>
                )}
                {newItemType === 'packaging' && newItemData.stock && parseInt(newItemData.stock) > 0 && (
                  <p className="text-xs text-blue-600 dark:text-blue-400">Required when adding stock</p>
                )}
              </div>
            </div>


          </div>

          <DialogFooter className="flex gap-2 flex-col-reverse sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setAddItemDialog(false)}
              disabled={isAddingItem}
              className="text-xs sm:text-sm w-full sm:w-auto h-9 sm:h-10"
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddItem}
              disabled={isAddingItem || !newItemData.name}
              className="text-xs sm:text-sm w-full sm:w-auto h-9 sm:h-10"
            >
              {isAddingItem ? "Adding..." : "Add Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}