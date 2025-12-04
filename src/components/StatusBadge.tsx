import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type OrderStatus = "pending" | "production" | "shipped" | "missing";

interface StatusBadgeProps {
  status: OrderStatus;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const statusConfig = {
    pending: {
      label: "Pending",
      className: "bg-status-pending/10 text-status-pending border-status-pending/20",
    },
    production: {
      label: "In Production",
      className: "bg-status-production/10 text-status-production border-status-production/20",
    },
    shipped: {
      label: "Shipped",
      className: "bg-status-completed/10 text-status-completed border-status-completed/20",
    },
    missing: {
      label: "Missing Items",
      className: "bg-status-missing/10 text-status-missing border-status-missing/20",
    },
  };

  const config = statusConfig[status];

  return (
    <Badge variant="outline" className={cn(config.className, "font-medium", className)}>
      {config.label}
    </Badge>
  );
}
