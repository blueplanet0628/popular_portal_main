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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Package, Search, Calendar, TrendingUp, Box, DollarSign } from "lucide-react";
import {
  getProcessingInRecords,
  getProcessingInStats,
  type ProcessingIn,
  type ProcessingInFilters,
} from "@/lib/processing-in-management";
import { useToast } from "@/hooks/use-toast";

export default function ProcessingIn() {
  const [records, setRecords] = useState<ProcessingIn[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<ProcessingInFilters>({});
  const [searchTerm, setSearchTerm] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    loadData();
  }, [filters]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [recordsResult, statsResult] = await Promise.all([
        getProcessingInRecords(filters),
        getProcessingInStats(),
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
      console.error("Error loading processing in data:", error);
      toast({
        title: "Error",
        description: "Failed to load processing in records",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    if (searchTerm) {
      setFilters({ ...filters, lotNumber: searchTerm });
    } else {
      const { lotNumber, ...rest } = filters;
      setFilters(rest);
    }
  };

  const filteredRecords = records.filter((record) => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      record.lot_number?.toLowerCase().includes(search) ||
      record.client?.toLowerCase().includes(search) ||
      record.supplier?.toLowerCase().includes(search)
    );
  });

  const formatDate = (dateString?: string) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString();
  };

  const formatCurrency = (value?: number) => {
    if (!value) return "$0.00";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(value);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Processing In</h1>
          <p className="text-muted-foreground">
            Track incoming materials and inventory
          </p>
        </div>
        <Button className="gap-2">
          <Package className="h-4 w-4" />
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
                    Total Boxes
                  </p>
                  <p className="text-3xl font-bold">{stats.totalBoxes}</p>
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
                    Total Value
                  </p>
                  <p className="text-3xl font-bold">
                    {formatCurrency(stats.totalValue)}
                  </p>
                </div>
                <DollarSign className="h-8 w-8 text-status-completed" />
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
                placeholder="Search by lot#, client, supplier..."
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
          <CardTitle>Processing In Records</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">Loading...</p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-8">
              <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No records found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Lot #</TableHead>
                    <TableHead>Boxes</TableHead>
                    <TableHead>Qty/Box</TableHead>
                    <TableHead>Weight</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Exp Certificate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecords.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>{formatDate(record.date)}</TableCell>
                      <TableCell>
                        <div className="font-medium">{record.client || "N/A"}</div>
                      </TableCell>
                      <TableCell>{record.supplier || "N/A"}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{record.lot_number || "N/A"}</Badge>
                      </TableCell>
                      <TableCell>{record.boxes || 0}</TableCell>
                      <TableCell>{record.qty_per_box || 0}</TableCell>
                      <TableCell>{record.weight || "N/A"}</TableCell>
                      <TableCell className="font-semibold">
                        {formatCurrency(record.total)}
                      </TableCell>
                      <TableCell>
                        {record.exp_certificate ? (
                          <Badge className="bg-status-completed/10 text-status-completed border-status-completed/20">
                            Yes
                          </Badge>
                        ) : (
                          <Badge variant="outline">No</Badge>
                        )}
                      </TableCell>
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