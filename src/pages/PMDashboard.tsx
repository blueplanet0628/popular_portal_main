import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Factory, Package, FileText, AlertTriangle, TrendingUp } from "lucide-react";

export default function PMDashboard() {
  const stats = [
    { label: "Active Production", value: "8", icon: Factory, color: "text-status-production" },
    { label: "Inventory Items", value: "156", icon: Package, color: "text-status-completed" },
    { label: "Pending SOPs", value: "3", icon: FileText, color: "text-status-pending" },
    { label: "Low Stock Alerts", value: "5", icon: AlertTriangle, color: "text-status-missing" },
  ];

  const productionQueue = [
    {
      order: "ORD-2024-001",
      product: "Lavender Face Serum",
      quantity: 500,
      priority: "high",
      stage: "Mixing",
      completion: 65,
    },
    {
      order: "ORD-2024-004",
      product: "Aloe Vera Gel",
      quantity: 750,
      priority: "medium",
      stage: "Quality Check",
      completion: 90,
    },
    {
      order: "ORD-2024-005",
      product: "Chamomile Cleanser",
      quantity: 400,
      priority: "low",
      stage: "Packaging",
      completion: 45,
    },
  ];

  const lowStockItems = [
    { name: "Rose Extract", current: 2, required: 10, unit: "L" },
    { name: "Glass Bottles (500ml)", current: 50, required: 200, unit: "units" },
    { name: "Vitamin C Powder", current: 500, required: 2000, unit: "g" },
    { name: "Essential Oil - Lavender", current: 1, required: 5, unit: "L" },
    { name: "Pump Dispensers", current: 30, required: 150, unit: "units" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Production Manager Dashboard</h1>
          <p className="text-muted-foreground">Manage production schedules and inventory</p>
        </div>
        <Button className="gap-2">
          <FileText className="h-4 w-4" />
          Generate SOP
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, idx) => (
          <Card key={idx} className="hover:shadow-md transition-all">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{stat.label}</p>
                  <p className="text-3xl font-bold">{stat.value}</p>
                </div>
                <stat.icon className={`h-8 w-8 ${stat.color}`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Production Queue */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Factory className="h-5 w-5" />
              Production Queue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {productionQueue.map((item, idx) => (
                <div key={idx} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold">{item.product}</p>
                      <p className="text-sm text-muted-foreground">{item.order}</p>
                    </div>
                    <Badge
                      variant={item.priority === "high" ? "destructive" : "outline"}
                      className={
                        item.priority === "medium"
                          ? "bg-status-pending/10 text-status-pending border-status-pending/20"
                          : ""
                      }
                    >
                      {item.priority}
                    </Badge>
                  </div>
                  <div className="text-sm">
                    <span className="text-muted-foreground">Stage:</span>
                    <span className="font-medium ml-2">{item.stage}</span>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium">{item.completion}%</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-primary transition-all"
                        style={{ width: `${item.completion}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Low Stock Alerts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-status-missing" />
              Low Stock Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {lowStockItems.map((item, idx) => (
                <div key={idx} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-2">
                    <p className="font-semibold">{item.name}</p>
                    <Badge variant="outline" className="bg-status-missing/10 text-status-missing border-status-missing/20">
                      Low
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Current:</span>
                      <span className="font-medium ml-1">{item.current} {item.unit}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Required:</span>
                      <span className="font-medium ml-1">{item.required} {item.unit}</span>
                    </div>
                  </div>
                  <div className="mt-2">
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-status-missing"
                        style={{ width: `${(item.current / item.required) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Today's Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-4 gap-6">
            <div>
              <p className="text-2xl font-bold">8</p>
              <p className="text-sm text-muted-foreground">Batches in Progress</p>
            </div>
            <div>
              <p className="text-2xl font-bold">3</p>
              <p className="text-sm text-muted-foreground">Completed Today</p>
            </div>
            <div>
              <p className="text-2xl font-bold">2</p>
              <p className="text-sm text-muted-foreground">Quality Checks Pending</p>
            </div>
            <div>
              <p className="text-2xl font-bold">92%</p>
              <p className="text-sm text-muted-foreground">On-Time Rate</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
