import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search, DollarSign } from "lucide-react";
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
import {
  getAllIngredientCosts,
  searchIngredientCosts,
  type IngredientCost,
} from "@/lib/ingredient-cost-management";

const ITEMS_PER_PAGE = 15;

export default function IngredientsCost() {
  const [ingredients, setIngredients] = useState<IngredientCost[]>([]);
  const [filteredIngredients, setFilteredIngredients] = useState<IngredientCost[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const { toast } = useToast();

  useEffect(() => {
    loadIngredients();
  }, []);

  useEffect(() => {
    filterIngredients();
    setCurrentPage(1); // Reset to first page when search changes
  }, [ingredients, searchQuery]);

  const loadIngredients = async () => {
    try {
      setLoading(true);
      const data = await getAllIngredientCosts();
      setIngredients(data);
      setFilteredIngredients(data);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load ingredient costs",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filterIngredients = async () => {
    if (searchQuery.trim()) {
      try {
        const results = await searchIngredientCosts(searchQuery);
        setFilteredIngredients(results);
      } catch (error) {
        console.error("Search failed:", error);
        setFilteredIngredients(ingredients);
      }
    } else {
      setFilteredIngredients(ingredients);
    }
  };

  const formatPrice = (price: number | null | undefined) => {
    // Treat null/undefined as 0
    const numPrice = price ?? 0;
    if (isNaN(numPrice)) return "$0.00";
    return `$${Number(numPrice).toFixed(2)}`;
  };

  // Pagination calculations
  const totalPages = Math.ceil(filteredIngredients.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedIngredients = filteredIngredients.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Ingredients Cost Reference</h1>
          <p className="text-muted-foreground">
            View ingredient pricing information
          </p>
        </div>
      </div>

      {/* Stats Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Ingredients</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ingredients.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Price/oz</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(() => {
                if (ingredients.length === 0) return "N/A";
                // Only include ingredients with valid prices (not null/undefined)
                const withPrices = ingredients.filter((i) => i.price_per_oz !== null && i.price_per_oz !== undefined && i.price_per_oz > 0);
                if (withPrices.length === 0) return "N/A";
                const avg = withPrices.reduce((sum, i) => sum + (i.price_per_oz || 0), 0) / withPrices.length;
                return formatPrice(avg);
              })()}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Price Range</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(() => {
                if (ingredients.length === 0) return "N/A";
                // Only include ingredients with valid prices (not null/undefined)
                const withPrices = ingredients.filter((i) => i.price_per_oz !== null && i.price_per_oz !== undefined && i.price_per_oz > 0);
                if (withPrices.length === 0) return "N/A";
                const prices = withPrices.map((i) => i.price_per_oz as number);
                const min = Math.min(...prices);
                const max = Math.max(...prices);
                return `${formatPrice(min)} - ${formatPrice(max)}`;
              })()}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by ingredient name..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Results count */}
      <div className="text-sm text-muted-foreground">
        Showing {startIndex + 1}-{Math.min(endIndex, filteredIngredients.length)} of {filteredIngredients.length} ingredients
        {searchQuery && ` (filtered from ${ingredients.length} total)`}
      </div>

      {/* Ingredients Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center">
              <p className="text-muted-foreground">Loading ingredients...</p>
            </div>
          ) : filteredIngredients.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-muted-foreground">
                No ingredients found matching your search
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ingredient Name</TableHead>
                  <TableHead className="text-right">Price per Oz</TableHead>
                  <TableHead className="text-right">Last Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedIngredients.map((ingredient) => (
                  <TableRow key={ingredient.id}>
                    <TableCell className="font-medium">
                      {ingredient.ingredient}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatPrice(ingredient.price_per_oz)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {new Date(ingredient.updated_at).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {!loading && filteredIngredients.length > 0 && totalPages > 1 && (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                onClick={() => currentPage > 1 && handlePageChange(currentPage - 1)}
                className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
              />
            </PaginationItem>
            
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
              // Show first page, last page, current page, and pages around current
              const showPage = 
                page === 1 || 
                page === totalPages || 
                (page >= currentPage - 1 && page <= currentPage + 1);
              
              if (!showPage) {
                // Show ellipsis for skipped pages
                if (page === currentPage - 2 || page === currentPage + 2) {
                  return (
                    <PaginationItem key={page}>
                      <span className="flex h-9 w-9 items-center justify-center">...</span>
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
                    className="cursor-pointer"
                  >
                    {page}
                  </PaginationLink>
                </PaginationItem>
              );
            })}

            <PaginationItem>
              <PaginationNext
                onClick={() => currentPage < totalPages && handlePageChange(currentPage + 1)}
                className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
}