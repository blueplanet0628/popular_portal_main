import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PackageOpen, Search, TrendingUp, Box, Package } from "lucide-react";
import {
  getProcessingOutRecords,
  getProcessingOutStats,
  type ProcessingOut,
  type ProcessingOutFilters,
} from "@/lib/processing-out-management";
import { useToast } from "@/hooks/use-toast";

export default function ProcessingOut() {
  const [records, setRecords] = useState<ProcessingOut[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<ProcessingOutFilters>({});
  const [searchTerm, setSearchTerm] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    loadData();
  }, [filters]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [recordsResult, statsResult] = await Promise.all([
        getProcessingOutRecords(filters),
        getProcessingOutStats(),
      ]);

      if (recordsResult.error) {
        throw recordsResult.error;
      }

      if (statsResult.error) {
        throw statsResult.error;
      }

      setRecords(recordsResult.data || []);
      setStats(statsResult.data);
    } catch (error) {
      console.error("Error loading processing out data:", error);
      toast({
        title: "Error",
        description: "Failed to load processing out records",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    if (searchTerm) {
      setFilters({ ...filters, orderID: searchTerm });
    } else {
      const { orderID, ...rest } = filters;
      setFilters(rest);
    }
  };

  const filteredRecords = records.filter((record) => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      record.order_id?.toLowerCase().includes(search) ||
      record.product?.toLowerCase().includes(search) ||
      record.invoice_number?.toLowerCase().includes(search)
    );
  });

  const formatDate = (dateString?: string) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Processing Out</h1>
          <p className="text-muted-foreground">
            Track outgoing products and shipments
          </p>
        </div>
        <Button className="gap-2">
          <PackageOpen className="h-4 w-4" />
          Export Report
        </Button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid md:grid-cols-4 gap-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">
                    Total Records
                  </p>
                  <p className="text-3xl font-bold">{stats.totalRecords}</p>
                </div>
                <Package className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">
                    Total Cases
                  </p>
                  <p className="text-3xl font-bold">{stats.totalCases}</p>
                </div>
                <Box className="h-8 w-8 text-status-production" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">
                    Total Quantity
                  </p>
                  <p className="text-3xl font-bold">{stats.totalQty}</p>
                </div>
                <PackageOpen className="h-8 w-8 text-status-completed" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">
                    This Month
                  </p>
                  <p className="text-3xl font-bold">{stats.thisMonth}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-accent" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-4 gap-4">
            <div className="flex gap-2">
              <Input
                placeholder="Search by order ID, product, invoice..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              />
              <Button onClick={handleSearch} size="icon">
                <Search className="h-4 w-4" />
              </Button>
            </div>
            <Input
              type="date"
              placeholder="From Date"
              onChange={(e) =>
                setFilters({ ...filters, dateFrom: e.target.value })
              }
            />
            <Input
              type="date"
              placeholder="To Date"
              onChange={(e) =>
                setFilters({ ...filters, dateTo: e.target.value })
              }
            />
            <Button
              variant="outline"
              onClick={() => {
                setFilters({});
                setSearchTerm("");
              }}
            >
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Records Table */}
      <Card>
        <CardHeader>
          <CardTitle>Processing Out Records</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">Loading...</p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-8">
              <PackageOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No records found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Order ID</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Cases</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Invoice #</TableHead>
                    <TableHead>Exp.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecords.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>{formatDate(record.date)}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{record.order_id || "N/A"}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{record.product || "N/A"}</div>
                      </TableCell>
                      <TableCell>{record.cases || 0}</TableCell>
                      <TableCell>{record.qty || 0}</TableCell>
                      <TableCell>
                        <Badge className="bg-primary/10 text-primary border-primary/20">
                          {record.invoice_number || "N/A"}
                        </Badge>
                      </TableCell>
                      <TableCell>{record.exp || "N/A"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}