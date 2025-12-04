import { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, Download, Eye, Plus, Clock, CheckCircle, ExternalLink, Loader2, Search, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Database } from "@/types/supabase";
import { useToast } from "@/hooks/use-toast";

type SOP = Database['public']['Tables']['sops']['Row'];

export default function SOPs() {
  const [sops, setSops] = useState<SOP[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [approvalFilter, setApprovalFilter] = useState<string>("all");
  const [documentFilter, setDocumentFilter] = useState<string>("all");
  const { toast } = useToast();

  useEffect(() => {
    fetchSOPs();
  }, []);

  const fetchSOPs = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('sops')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) throw error;
      setSops(data || []);
    } catch (error: any) {
      console.error('Error fetching SOPs:', error);
      toast({
        title: "Error",
        description: "Failed to load SOPs. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const openNotionPage = (notionId: string) => {
    const notionUrl = `https://www.notion.so/${notionId.replace(/-/g, '')}`;
    window.open(notionUrl, '_blank');
  };

  const openGoogleDoc = (url: string) => {
    window.open(url, '_blank');
  };

  const clearFilters = () => {
    setSearchQuery("");
    setApprovalFilter("all");
    setDocumentFilter("all");
  };

  const hasActiveFilters = searchQuery || approvalFilter !== "all" || documentFilter !== "all";

  // Filter and search SOPs
  const filteredSOPs = useMemo(() => {
    return sops.filter((sop) => {
      // Search filter
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch = !searchQuery || 
        sop.sop?.toLowerCase().includes(searchLower) ||
        sop.product?.toLowerCase().includes(searchLower) ||
        sop.brand?.toLowerCase().includes(searchLower) ||
        sop.batch_id?.toLowerCase().includes(searchLower) ||
        sop.change_id?.toLowerCase().includes(searchLower) ||
        sop.event_id?.toLowerCase().includes(searchLower) ||
        sop.training_id?.toLowerCase().includes(searchLower);

      // Approval filter
      const matchesApproval = 
        approvalFilter === "all" ||
        (approvalFilter === "approved" && sop.approved_by_maria) ||
        (approvalFilter === "pending" && !sop.approved_by_maria);

      // Document filter
      const matchesDocument = 
        documentFilter === "all" ||
        (documentFilter === "with-docs" && sop.mmr_sop_url) ||
        (documentFilter === "without-docs" && !sop.mmr_sop_url);

      return matchesSearch && matchesApproval && matchesDocument;
    });
  }, [sops, searchQuery, approvalFilter, documentFilter]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Standard Operating Procedures</h1>
          <p className="text-muted-foreground">
            cGMP-compliant SOPs linked with PurOlea Notion GMP Hub
          </p>
        </div>
        <Button className="gap-2" onClick={() => toast({
          title: "Coming Soon",
          description: "Create new SOP functionality will be available soon.",
        })}>
          <Plus className="h-4 w-4" />
          Create New SOP
        </Button>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search Input */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by SOP name, product, brand, batch ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Approval Status Filter */}
            <Select value={approvalFilter} onValueChange={setApprovalFilter}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Approval Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
              </SelectContent>
            </Select>

            {/* Document Filter */}
            <Select value={documentFilter} onValueChange={setDocumentFilter}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Documents" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Documents</SelectItem>
                <SelectItem value="with-docs">With Documents</SelectItem>
                <SelectItem value="without-docs">Without Documents</SelectItem>
              </SelectContent>
            </Select>

            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <Button 
                variant="outline" 
                size="icon"
                onClick={clearFilters}
                title="Clear all filters"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Results Count */}
          {hasActiveFilters && (
            <div className="mt-4 text-sm text-muted-foreground">
              Showing {filteredSOPs.length} of {sops.length} SOPs
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total SOPs</p>
                <p className="text-3xl font-bold">{sops.length}</p>
              </div>
              <FileText className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Approved</p>
                <p className="text-3xl font-bold">
                  {sops.filter((s) => s.approved_by_maria).length}
                </p>
              </div>
              <CheckCircle className="h-8 w-8 text-status-completed" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Pending</p>
                <p className="text-3xl font-bold">
                  {sops.filter((s) => !s.approved_by_maria).length}
                </p>
              </div>
              <Clock className="h-8 w-8 text-status-pending" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">With Documents</p>
                <p className="text-3xl font-bold">
                  {sops.filter((s) => s.mmr_sop_url).length}
                </p>
              </div>
              <FileText className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* SOP List */}
      {sops.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No SOPs Found</h3>
            <p className="text-muted-foreground mb-4">
              SOPs will appear here once they are synced from Notion.
            </p>
            <Button variant="outline">Sync from Notion</Button>
          </CardContent>
        </Card>
      ) : filteredSOPs.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Search className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No SOPs Match Your Filters</h3>
            <p className="text-muted-foreground mb-4">
              Try adjusting your search or filter criteria.
            </p>
            <Button variant="outline" onClick={clearFilters}>
              Clear Filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredSOPs.map((sop) => (
            <Card key={sop.id} className="hover:shadow-md transition-all">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold">{sop.sop}</h3>
                      <Badge
                        variant="outline"
                        className={
                          sop.approved_by_maria
                            ? "bg-status-completed/10 text-status-completed border-status-completed/20"
                            : "bg-status-pending/10 text-status-pending border-status-pending/20"
                        }
                      >
                        {sop.approved_by_maria ? "Approved" : "Pending"}
                      </Badge>
                      {sop.approved_by_maria && (
                        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                          Approved by Maria
                        </Badge>
                      )}
                    </div>
                    
                    <div className="grid md:grid-cols-3 gap-4 text-sm mb-3">
                      {sop.product && (
                        <div>
                          <p className="text-muted-foreground">Product</p>
                          <p className="font-medium">{sop.product}</p>
                        </div>
                      )}
                      {sop.brand && (
                        <div>
                          <p className="text-muted-foreground">Brand</p>
                          <p className="font-medium">{sop.brand}</p>
                        </div>
                      )}
                      {sop.batch_id && (
                        <div>
                          <p className="text-muted-foreground">Batch ID</p>
                          <p className="font-medium">{sop.batch_id}</p>
                        </div>
                      )}
                    </div>

                    <div className="grid md:grid-cols-3 gap-4 text-sm">
                      {sop.change_id && (
                        <div>
                          <p className="text-muted-foreground">Change ID</p>
                          <p className="font-medium">{sop.change_id}</p>
                        </div>
                      )}
                      {sop.event_id && (
                        <div>
                          <p className="text-muted-foreground">Event ID</p>
                          <p className="font-medium">{sop.event_id}</p>
                        </div>
                      )}
                      {sop.training_id && (
                        <div>
                          <p className="text-muted-foreground">Training ID</p>
                          <p className="font-medium">{sop.training_id}</p>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 text-sm text-muted-foreground">
                      Last updated: {formatDate(sop.updated_at)}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap">
                  {sop.mmr_sop_url && (
                    <Button 
                      variant="default" 
                      size="sm" 
                      className="gap-2"
                      onClick={() => openGoogleDoc(sop.mmr_sop_url!)}
                    >
                      <ExternalLink className="h-4 w-4" />
                      Open MMR + SOP
                    </Button>
                  )}
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => openNotionPage(sop.notion_id)}
                  >
                    View in Notion
                  </Button>
                  {sop.warehouse_log && (
                    <Badge variant="secondary" className="px-3 py-1">
                      Warehouse Log: {sop.warehouse_log}
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Notion Integration Info */}
      <Card className="bg-gradient-secondary border-primary/20">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <FileText className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold mb-2">Notion GMP Hub Integration</h3>
              <p className="text-sm text-muted-foreground mb-4">
                All SOPs are automatically synchronized with your PurOlea Notion GMP Hub for centralized
                compliance documentation and team collaboration. The database ID is: 26dcb3d934c6818cb423dbd678c71988
              </p>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => window.open('https://www.notion.so/26dcb3d934c6818cb423dbd678c71988', '_blank')}
                >
                  Open Notion GMP Hub
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={fetchSOPs}
                >
                  Refresh Data
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}