import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Download, Plus, ExternalLink, Package2, CheckCircle2, RefreshCw, X, Trash2 } from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  getAllProducts,
  getProductsCount,
  getActiveProductsCount,
  getOrganicProductsCount,
  getCategoriesCount,
  openFileInBrowser,
  resolveClientNames,
  getClients,
  createProductWithFiles,
  deleteProduct,
  type Product,
} from "@/lib/product-management";

export default function Products() {
  const [searchQuery, setSearchQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [resolvedClients, setResolvedClients] = useState<Map<string, string>>(new Map());
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [clients, setClients] = useState<Array<{ notion_id: string; brand_name: string; email: string }>>([]);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [formData, setFormData] = useState({
    productName: "",
    category: "",
    clientNotionId: "",
    fdaNdc: "",
    organic: false,
    status: "",
  });
  const [formulaFile, setFormulaFile] = useState<File | null>(null);
  const [mmrFile, setMmrFile] = useState<File | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const ITEMS_PER_PAGE = isMobile ? 1 : 5;

  useEffect(() => {
    fetchProducts();
    loadClients();
  }, []);

  const loadClients = async () => {
    try {
      const clientsData = await getClients();
      setClients(clientsData);
    } catch (error) {
      console.error('Error loading clients:', error);
    }
  };

  useEffect(() => {
    // Reset to first page when search query changes
    setCurrentPage(1);
  }, [searchQuery]);

  useEffect(() => {
    // Resolve all unique client notion_ids in batch
    const resolveClients = async () => {
      if (products.length === 0) {
        setResolvedClients(new Map());
        return;
      }

      try {
        const uniqueClientStrings = new Set(
          products
            .map(p => p.clients)
            .filter(c => c && c.trim().length > 0)
        );

        const clientMap = new Map<string, string>();

        for (const clientString of uniqueClientStrings) {
          if (clientString) {
            const resolvedName = await resolveClientNames(clientString);
            clientMap.set(clientString, resolvedName);
          }
        }

        setResolvedClients(clientMap);
      } catch (error) {
        console.error('Error resolving clients:', error);
        setResolvedClients(new Map());
      }
    };

    resolveClients();
  }, [products]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const data = await getAllProducts();
      setProducts(data);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to fetch products",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      productName: "",
      category: "",
      clientNotionId: "",
      fdaNdc: "",
      organic: false,
      status: "",
    });
    setFormulaFile(null);
    setMmrFile(null);
  };

  const handleOpenCreateDialog = () => {
    resetForm();
    setShowCreateDialog(true);
  };

  const handleCloseCreateDialog = () => {
    setShowCreateDialog(false);
    resetForm();
  };

  const handleCreateProduct = async () => {
    if (!formData.productName.trim()) {
      toast({
        title: "Error",
        description: "Product name is required",
        variant: "destructive",
      });
      return;
    }

    try {
      setCreatingProduct(true);
      await createProductWithFiles({
        productName: formData.productName,
        category: formData.category || undefined,
        clientNotionId: formData.clientNotionId || undefined,
        fdaNdc: formData.fdaNdc || undefined,
        organic: formData.organic,
        status: formData.status || undefined,
        formulaFile: formulaFile || undefined,
        mmrFile: mmrFile || undefined,
      });

      toast({
        title: "Success",
        description: "Product created successfully",
      });

      handleCloseCreateDialog();
      await fetchProducts();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to create product",
        variant: "destructive",
      });
    } finally {
      setCreatingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    const confirmed = confirm(`Delete product "${product.product_name}"? This cannot be undone.`);
    if (!confirmed) {
      return;
    }

    setDeletingProductId(product.id);
    try {
      await deleteProduct(product.id);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      toast({
        title: "Deleted",
        description: `${product.product_name} removed`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete product",
        variant: "destructive",
      });
    } finally {
      setDeletingProductId(null);
    }
  };

  const filteredProducts = products.filter((product) =>
    product.product_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.category?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.clients?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.fda_ndc?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Calculate pagination
  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE);
  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return filteredProducts.slice(startIndex, endIndex);
  }, [filteredProducts, currentPage]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Export to CSV
  const handleExportCSV = () => {
    try {
      if (filteredProducts.length === 0) {
        toast({
          title: "No Data",
          description: "There are no products to export",
          variant: "destructive",
        });
        return;
      }

      // Prepare headers
      const headers = [
        'Product Name',
        'Category',
        'Clients',
        'FDA-NDC',
        'Organic',
        'Status',
        'Formula URL',
        'MMR URL',
        'Created At',
        'Updated At'
      ];

      // Prepare data rows
      const rows = filteredProducts.map(product => [
        product.product_name,
        product.category || '',
        resolvedClients.get(product.clients || '') || '',
        product.fda_ndc || '',
        product.organic ? 'Yes' : 'No',
        product.status || '',
        product.formula_url || '',
        product.mmr_url || '',
        new Date(product.created_at).toLocaleDateString(),
        new Date(product.updated_at).toLocaleDateString(),
      ]);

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
      link.setAttribute('download', `products-${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "Success",
        description: `Exported ${filteredProducts.length} product(s) to CSV`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to export CSV",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: string | null) => {
    if (!status) return <Badge variant="outline">No Status</Badge>;
    
    const statusLower = status.toLowerCase();
    if (statusLower.includes("active") || statusLower.includes("approved")) {
      return <Badge variant="outline" className="bg-status-completed/10 text-status-completed border-status-completed/20">{status}</Badge>;
    } else if (statusLower.includes("pending") || statusLower.includes("review")) {
      return <Badge variant="outline" className="bg-status-pending/10 text-status-pending border-status-pending/20">{status}</Badge>;
    } else if (statusLower.includes("inactive") || statusLower.includes("discontinued")) {
      return <Badge variant="outline" className="bg-status-missing/10 text-status-missing border-status-missing/20">{status}</Badge>;
    }
    return <Badge variant="outline">{status}</Badge>;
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

  const organicCount = products.filter((p) => p.organic).length;
  const activeCount = products.filter((p) => 
    p.status?.toLowerCase().includes("active") || p.status?.toLowerCase().includes("approved")
  ).length;

  return (
    <div className="space-y-4 sm:space-y-6 p-2 sm:p-4 md:p-6 w-full max-w-full overflow-x-hidden" style={{padding: "6px"}}>
      <div className="w-full max-w-full overflow-x-hidden">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 break-words">Products & Formulas</h1>
          <p className="text-xs sm:text-sm md:text-base text-muted-foreground">Manage product catalog and formulations</p>
        </div>
        <div className="flex gap-2 w-full lg:w-auto">
          <Button 
            variant="default" 
            className="gap-2 text-xs sm:text-sm h-9 sm:h-10 flex-1 lg:flex-none min-h-[36px] sm:min-h-[40px]" 
            onClick={handleOpenCreateDialog}
            disabled={creatingProduct}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden xs:inline">Add Product</span>
            <span className="xs:hidden">Add</span>
          </Button>
          <Button 
            variant="outline" 
            className="gap-2 text-xs sm:text-sm h-9 sm:h-10 flex-1 lg:flex-none min-h-[36px] sm:min-h-[40px]" 
            onClick={fetchProducts}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden xs:inline">Refresh</span>
            <span className="xs:hidden">Refresh</span>
          </Button>
          <Button 
            variant="outline" 
            className="gap-2 text-xs sm:text-sm h-9 sm:h-10 flex-1 lg:flex-none min-h-[36px] sm:min-h-[40px]" 
            onClick={handleExportCSV}
          >
            <Download className="h-4 w-4" />
            <span className="hidden xs:inline">Export</span>
            <span className="xs:hidden">Export</span>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6 w-full">
        <Card className="col-span-2 lg:col-span-1 w-full overflow-hidden">
          <CardContent className="p-3 sm:p-4 md:p-6">
            <div className="flex items-center justify-between gap-2 sm:gap-3 w-full">
              <div className="flex-1 min-w-0 overflow-hidden">
                <p className="text-xs sm:text-sm text-muted-foreground mb-1 truncate">Total Products</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold truncate">{products.length}</p>
              </div>
              <Package2 className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-primary flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
        <Card className="w-full overflow-hidden">
          <CardContent className="p-3 sm:p-4 md:p-6">
            <div className="flex items-center justify-between gap-2 sm:gap-3 w-full">
              <div className="flex-1 min-w-0 overflow-hidden">
                <p className="text-xs sm:text-sm text-muted-foreground mb-1 truncate">Active</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold truncate">{activeCount}</p>
              </div>
              <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-status-completed flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
        <Card className="w-full overflow-hidden">
          <CardContent className="p-3 sm:p-4 md:p-6">
            <div className="flex items-center justify-between gap-2 sm:gap-3 w-full">
              <div className="flex-1 min-w-0 overflow-hidden">
                <p className="text-xs sm:text-sm text-muted-foreground mb-1 truncate">Organic</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold truncate">{organicCount}</p>
              </div>
              <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-green-600 flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
        <Card className="w-full overflow-hidden">
          <CardContent className="p-3 sm:p-4 md:p-6">
            <div className="flex items-center justify-between gap-2 sm:gap-3 w-full">
              <div className="flex-1 min-w-0 overflow-hidden">
                <p className="text-xs sm:text-sm text-muted-foreground mb-1 truncate">Categories</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold truncate">
                  {new Set(products.map(p => p.category).filter(Boolean)).size}
                </p>
              </div>
              <Package2 className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-blue-600 flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-3 sm:p-4 md:p-6">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              className="pl-10 text-xs sm:text-sm h-9 sm:h-10 w-full max-w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Results count */}
      {!loading && filteredProducts.length > 0 && (
        <div className="text-xs sm:text-sm text-muted-foreground px-2">
          Showing {filteredProducts.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1} to{" "}
          {Math.min(currentPage * ITEMS_PER_PAGE, filteredProducts.length)} of {filteredProducts.length} products
          {searchQuery ? ` (filtered from ${products.length} total)` : ""}
        </div>
      )}

      {/* Products List */}
      <Card>
        <CardHeader className="p-3 sm:p-4 md:p-6">
          <CardTitle className="text-lg sm:text-xl">Products ({filteredProducts.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-4 md:p-6">
          {loading ? (
            <div className="text-center py-8 text-muted-foreground text-sm">Loading products...</div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              {searchQuery ? "No products found matching your search" : "No products available"}
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4 w-full">
              {paginatedProducts.map((product) => (
                <div key={product.id} className="border rounded-lg p-3 sm:p-4 hover:bg-muted/30 transition-colors w-full max-w-full overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-3 w-full">
                    <div className="flex-1 min-w-0 overflow-hidden">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h3 className="font-semibold text-sm sm:text-base lg:text-lg break-words leading-tight">{product.product_name}</h3>
                        {product.organic && (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs flex-shrink-0">
                            ORGANIC
                          </Badge>
                        )}
                      </div>
                      {product.category && (
                        <p className="text-xs sm:text-sm text-muted-foreground break-words">{product.category}</p>
                      )}
                    </div>
                    <div className="flex-shrink-0 mt-2 sm:mt-0">
                      {getStatusBadge(product.status)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 mb-4 text-xs sm:text-sm w-full">
                    {product.clients && (
                      <div className="min-w-0 col-span-2 sm:col-span-1 overflow-hidden">
                        <p className="text-xs text-muted-foreground mb-1">Clients</p>
                        <p className="font-medium break-words truncate" title={resolvedClients.get(product.clients) || 'N/A'}>{resolvedClients.get(product.clients) || 'N/A'}</p>
                      </div>
                    )}
                    {product.fda_ndc && (
                      <div className="min-w-0 col-span-2 sm:col-span-1 overflow-hidden">
                        <p className="text-xs text-muted-foreground mb-1">FDA-NDC</p>
                        <p className="font-medium break-words truncate" title={product.fda_ndc}>{product.fda_ndc}</p>
                      </div>
                    )}
                    <div className="min-w-0 overflow-hidden">
                      <p className="text-xs text-muted-foreground mb-1">Formula</p>
                      {product.formula_url ? (
                        <Button
                          variant="link"
                          size="sm"
                          className="h-auto p-1 sm:p-0 text-xs sm:text-sm font-medium text-primary hover:underline min-h-[32px] sm:min-h-auto"
                          onClick={() => handleFileClick(product.formula_url, "Formula")}
                        >
                          <span className="hidden sm:inline">View Formula</span>
                          <span className="sm:hidden">Formula</span>
                          <ExternalLink className="h-3 w-3 ml-1 flex-shrink-0" />
                        </Button>
                      ) : (
                        <p className="text-xs sm:text-sm text-muted-foreground">Not available</p>
                      )}
                    </div>
                    <div className="min-w-0 overflow-hidden">
                      <p className="text-xs text-muted-foreground mb-1">MMR</p>
                      {product.mmr_url ? (
                        <Button
                          variant="link"
                          size="sm"
                          className="h-auto p-1 sm:p-0 text-xs sm:text-sm font-medium text-primary hover:underline min-h-[32px] sm:min-h-auto"
                          onClick={() => handleFileClick(product.mmr_url, "MMR")}
                        >
                          <span className="hidden sm:inline">View MMR</span>
                          <span className="sm:hidden">MMR</span>
                          <ExternalLink className="h-3 w-3 ml-1 flex-shrink-0" />
                        </Button>
                      ) : (
                        <p className="text-xs sm:text-sm text-muted-foreground">Not available</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-3 border-t w-full">
                    <div className="text-xs text-muted-foreground">
                      Last updated: {new Date(product.updated_at).toLocaleDateString()}
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                      <Button
                        variant="destructive"
                        size="sm"
                        className="text-xs sm:text-sm flex items-center gap-2"
                        onClick={() => handleDeleteProduct(product)}
                        disabled={deletingProductId === product.id}
                      >
                        {deletingProductId === product.id ? "Deleting..." : "Delete"}
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {!loading && filteredProducts.length > 0 && totalPages > 1 && (
        <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-2 w-full">
          <div className="text-xs sm:text-sm text-muted-foreground order-2 sm:order-1 text-center sm:text-left">
            Page {currentPage} of {totalPages}
          </div>
          <div className="flex items-center justify-center gap-1 sm:gap-2 overflow-x-auto pb-2 sm:pb-0 order-1 sm:order-2 w-full sm:w-auto">
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => currentPage > 1 && handlePageChange(currentPage - 1)}
                    className={`text-xs sm:text-sm h-8 sm:h-9 px-2 sm:px-3 ${currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}`}
                  />
                </PaginationItem>
                
                <div className="flex items-center gap-1 mx-1 max-w-xs overflow-x-auto">
                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                    const page = currentPage <= 3 ? i + 1 : currentPage >= totalPages - 2 ? totalPages - 4 + i : currentPage - 2 + i;
                    if (page < 1 || page > totalPages) return null;
                    
                    return (
                      <PaginationItem key={page}>
                        <PaginationLink
                          onClick={() => handlePageChange(page)}
                          isActive={currentPage === page}
                          className="cursor-pointer text-xs sm:text-sm w-7 h-7 sm:w-8 sm:h-8 p-0 flex items-center justify-center flex-shrink-0"
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    );
                  })}
                </div>

                <PaginationItem>
                  <PaginationNext
                    onClick={() => currentPage < totalPages && handlePageChange(currentPage + 1)}
                    className={`text-xs sm:text-sm h-8 sm:h-9 px-2 sm:px-3 ${currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}`}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </div>
      )}

      {showCreateDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader className="sticky top-0 bg-background border-b flex flex-row items-center justify-between p-4 sm:p-6">
              <CardTitle>Create New Product</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCloseCreateDialog}
                disabled={creatingProduct}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Product Name *</label>
                <Input
                  placeholder="Enter product name"
                  value={formData.productName}
                  onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                  disabled={creatingProduct}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Category</label>
                <Input
                  placeholder="Enter product category"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  disabled={creatingProduct}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Client</label>
                <Select value={formData.clientNotionId} onValueChange={(value) => setFormData({ ...formData, clientNotionId: value })}>
                  <SelectTrigger disabled={creatingProduct}>
                    <SelectValue placeholder="Select a client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((client) => (
                      <SelectItem key={client.notion_id} value={client.notion_id}>
                        {client.brand_name} ({client.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">FDA-NDC</label>
                <Input
                  placeholder="Enter FDA-NDC code"
                  value={formData.fdaNdc}
                  onChange={(e) => setFormData({ ...formData, fdaNdc: e.target.value })}
                  disabled={creatingProduct}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Status</label>
                <Input
                  placeholder="e.g., Active, Pending, Inactive"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  disabled={creatingProduct}
                />
              </div>

              <div className="flex items-center gap-2">
                <Checkbox
                  id="organic"
                  checked={formData.organic}
                  onCheckedChange={(checked) => setFormData({ ...formData, organic: checked === true })}
                  disabled={creatingProduct}
                />
                <label htmlFor="organic" className="text-sm font-medium cursor-pointer">
                  Mark as Organic
                </label>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Formula File</label>
                <Input
                  type="file"
                  onChange={(e) => setFormulaFile(e.target.files?.[0] || null)}
                  disabled={creatingProduct}
                  accept=".pdf,.doc,.docx,.xls,.xlsx"
                />
                {formulaFile && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Selected: {formulaFile.name}
                  </p>
                )}
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">MMR File</label>
                <Input
                  type="file"
                  onChange={(e) => setMmrFile(e.target.files?.[0] || null)}
                  disabled={creatingProduct}
                  accept=".pdf,.doc,.docx,.xls,.xlsx"
                />
                {mmrFile && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Selected: {mmrFile.name}
                  </p>
                )}
              </div>

              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  onClick={handleCloseCreateDialog}
                  disabled={creatingProduct}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleCreateProduct}
                  disabled={creatingProduct || !formData.productName.trim()}
                  className="flex-1"
                >
                  {creatingProduct ? "Creating..." : "Create Product"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      </div>
    </div>
  );
}