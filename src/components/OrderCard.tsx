import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge, OrderStatus } from "./StatusBadge";
import { Calendar, Package, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface OrderCardProps {
  orderId: string;
  productName: string;
  quantity: number;
  status: OrderStatus;
  orderDate: string;
  estimatedDate?: string;
  missingItems?: string[];
  progress?: number;
}

export function OrderCard({
  orderId,
  productName,
  quantity,
  status,
  orderDate,
  estimatedDate,
  missingItems,
  progress = 0,
}: OrderCardProps) {
  return (
    <Card className="hover:shadow-md transition-all">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg">{productName}</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">Order #{orderId}</p>
          </div>
          <StatusBadge status={status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Quantity:</span>
            <span className="font-medium">{quantity} units</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Ordered:</span>
            <span className="font-medium">{orderDate}</span>
          </div>
        </div>

        {status === "production" && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Production Progress</span>
              <span className="font-medium">{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}

        {estimatedDate && (
          <div className="text-sm">
            <span className="text-muted-foreground">Estimated Completion:</span>
            <span className="font-medium ml-2">{estimatedDate}</span>
          </div>
        )}

        {missingItems && missingItems.length > 0 && (
          <div className="bg-status-missing/5 border border-status-missing/20 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-status-missing mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-status-missing">Missing Components</p>
                <ul className="text-sm text-muted-foreground mt-1 space-y-1">
                  {missingItems.map((item, idx) => (
                    <li key={idx}>• {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        <Button variant="outline" className="w-full">
          View Details
        </Button>
      </CardContent>
    </Card>
  );
}
