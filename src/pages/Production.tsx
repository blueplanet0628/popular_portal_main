import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Factory, Clock, Users, PlayCircle, PauseCircle, CheckCircle } from "lucide-react";

export default function Production() {
  const productionLines = [
    {
      id: "LINE-A",
      name: "Production Line A",
      status: "active",
      currentProduct: "Lavender Face Serum",
      orderId: "ORD-2024-001",
      progress: 65,
      operator: "John Smith",
      startTime: "08:00 AM",
      estimatedCompletion: "04:30 PM",
    },
    {
      id: "LINE-B",
      name: "Production Line B",
      status: "active",
      currentProduct: "Aloe Vera Gel",
      orderId: "ORD-2024-004",
      progress: 90,
      operator: "Sarah Johnson",
      startTime: "07:30 AM",
      estimatedCompletion: "02:00 PM",
    },
    {
      id: "LINE-C",
      name: "Production Line C",
      status: "idle",
      currentProduct: null,
      orderId: null,
      progress: 0,
      operator: "Available",
      startTime: null,
      estimatedCompletion: null,
    },
    {
      id: "LINE-D",
      name: "Production Line D",
      status: "maintenance",
      currentProduct: null,
      orderId: null,
      progress: 0,
      operator: "Maintenance Team",
      startTime: null,
      estimatedCompletion: "Tomorrow 10:00 AM",
    },
  ];

  const completedToday = [
    {
      orderId: "ORD-2024-005",
      product: "Tea Tree Oil Serum",
      quantity: 600,
      completedAt: "11:30 AM",
      line: "LINE-B",
    },
    {
      orderId: "ORD-2024-006",
      product: "Chamomile Cleanser",
      quantity: 400,
      completedAt: "09:45 AM",
      line: "LINE-A",
    },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-status-production/10 text-status-production border-status-production/20";
      case "idle":
        return "bg-muted text-muted-foreground border-border";
      case "maintenance":
        return "bg-status-pending/10 text-status-pending border-status-pending/20";
      default:
        return "bg-muted text-muted-foreground border-border";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Production Management</h1>
          <p className="text-muted-foreground">Monitor and manage production lines in real-time</p>
        </div>
        <Button className="gap-2">
          <Factory className="h-4 w-4" />
          Production Report
        </Button>
      </div>

      {/* Production Stats */}
      <div className="grid md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Active Lines</p>
                <p className="text-3xl font-bold">2/4</p>
              </div>
              <Factory className="h-8 w-8 text-status-production" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Completed Today</p>
                <p className="text-3xl font-bold">{completedToday.length}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-status-completed" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Units Produced</p>
                <p className="text-3xl font-bold">1,000</p>
              </div>
              <Users className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Efficiency</p>
                <p className="text-3xl font-bold">94%</p>
              </div>
              <Clock className="h-8 w-8 text-accent" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Production Lines */}
      <div>
        <h2 className="text-2xl font-bold mb-4">Production Lines</h2>
        <div className="grid lg:grid-cols-2 gap-6">
          {productionLines.map((line) => (
            <Card key={line.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{line.name}</CardTitle>
                  <Badge variant="outline" className={getStatusColor(line.status)}>
                    {line.status.charAt(0).toUpperCase() + line.status.slice(1)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {line.currentProduct ? (
                  <>
                    <div>
                      <p className="text-sm text-muted-foreground">Current Product</p>
                      <p className="font-semibold">{line.currentProduct}</p>
                      <p className="text-sm text-muted-foreground">Order: {line.orderId}</p>
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-muted-foreground">Progress</span>
                        <span className="font-medium">{line.progress}%</span>
                      </div>
                      <Progress value={line.progress} className="h-2" />
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Operator</p>
                        <p className="font-medium">{line.operator}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Started</p>
                        <p className="font-medium">{line.startTime}</p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-muted-foreground">Estimated Completion</p>
                        <p className="font-medium">{line.estimatedCompletion}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1 gap-2">
                        <PauseCircle className="h-4 w-4" />
                        Pause
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        View Details
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-center py-8">
                      <p className="text-muted-foreground mb-1">
                        {line.status === "maintenance" ? "Under Maintenance" : "Available"}
                      </p>
                      {line.operator && (
                        <p className="text-sm text-muted-foreground">{line.operator}</p>
                      )}
                      {line.estimatedCompletion && (
                        <p className="text-sm text-muted-foreground mt-2">
                          Ready: {line.estimatedCompletion}
                        </p>
                      )}
                    </div>
                    {line.status === "idle" && (
                      <Button variant="outline" className="w-full gap-2">
                        <PlayCircle className="h-4 w-4" />
                        Start Production
                      </Button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Completed Today */}
      <Card>
        <CardHeader>
          <CardTitle>Completed Today</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {completedToday.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-4 border rounded-lg bg-status-completed/5"
              >
                <div className="flex items-center gap-4">
                  <CheckCircle className="h-5 w-5 text-status-completed" />
                  <div>
                    <p className="font-semibold">{item.product}</p>
                    <p className="text-sm text-muted-foreground">
                      {item.orderId} • {item.quantity} units • {item.line}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-medium">{item.completedAt}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
