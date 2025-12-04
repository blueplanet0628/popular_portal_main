import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Bell,
  Package,
  AlertTriangle,
  CheckCircle,
  Clock,
  Truck,
  FileText,
  Trash2,
  CheckCheck,
} from "lucide-react";
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  deleteAllReadNotifications,
  getNotificationTypeSeverity,
  formatTimeAgo,
  type Notification,
} from "@/lib/notification-management";
import { useToast } from "@/hooks/use-toast";

export default function Notifications() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedNotifications, setSelectedNotifications] = useState<Set<string>>(new Set());

  // Fetch notifications
  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: getNotifications,
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  // Mark as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to mark notification as read",
        variant: "destructive",
      });
    },
  });

  // Mark all as read mutation
  const markAllAsReadMutation = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast({
        title: "Success",
        description: "All notifications marked as read",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to mark all as read",
        variant: "destructive",
      });
    },
  });

  // Delete notification mutation
  const deleteNotificationMutation = useMutation({
    mutationFn: deleteNotification,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast({
        title: "Success",
        description: "Notification deleted",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete notification",
        variant: "destructive",
      });
    },
  });

  // Delete all read mutation
  const deleteAllReadMutation = useMutation({
    mutationFn: deleteAllReadNotifications,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast({
        title: "Success",
        description: "All read notifications deleted",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete notifications",
        variant: "destructive",
      });
    },
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const getIconComponent = (type: string) => {
    switch (type) {
      case "user_registered":
        return FileText;
      case "order_created":
        return Package;
      case "order_status_incoming":
        return Package;
      case "order_status_pending":
        return Clock;
      case "order_status_in_production":
        return Truck;
      case "order_status_qc":
        return CheckCircle;
      case "order_status_ready_for_packing":
        return Package;
      case "order_status_completed":
        return CheckCircle;
      case "order_status_shipped":
        return Truck;
      case "order_status_cancelled":
        return AlertTriangle;
      case "missing_component_created":
        return AlertTriangle;
      default:
        return Bell;
    }
  };

  const getIconColor = (type: string) => {
    const severity = getNotificationTypeSeverity(type as any);
    switch (severity) {
      case "success":
        return "text-status-completed";
      case "warning":
        return "text-status-pending";
      case "info":
        return "text-status-production";
      default:
        return "text-muted-foreground";
    }
  };

  const getBgColor = (type: string) => {
    const severity = getNotificationTypeSeverity(type as any);
    switch (severity) {
      case "success":
        return "bg-status-completed/10";
      case "warning":
        return "bg-status-pending/10";
      case "info":
        return "bg-status-production/10";
      default:
        return "bg-muted";
    }
  };

  const handleMarkAsRead = (notificationId: string) => {
    markAsReadMutation.mutate(notificationId);
  };

  const handleMarkAllAsRead = () => {
    if (unreadCount === 0) {
      toast({
        title: "Info",
        description: "No unread notifications",
      });
      return;
    }
    markAllAsReadMutation.mutate();
  };

  const handleDeleteNotification = (notificationId: string) => {
    deleteNotificationMutation.mutate(notificationId);
    setSelectedNotifications((prev) => {
      const newSet = new Set(prev);
      newSet.delete(notificationId);
      return newSet;
    });
  };

  const handleDeleteAllRead = () => {
    const readCount = notifications.filter((n) => n.is_read).length;
    if (readCount === 0) {
      toast({
        title: "Info",
        description: "No read notifications to delete",
      });
      return;
    }
    deleteAllReadMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="space-y-4 sm:space-y-6 px-4 sm:px-0">
        <div className="flex flex-col items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold mb-2">Notifications</h1>
            <p className="text-sm sm:text-base text-muted-foreground">Loading notifications...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 px-4 sm:px-0">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 md:gap-6">
        <div className="w-full md:w-auto">
          <h1 className="text-2xl sm:text-3xl font-bold mb-2 flex flex-wrap items-center gap-2 sm:gap-3">
            Notifications
            {unreadCount > 0 && (
              <Badge variant="default" className="rounded-full text-xs sm:text-sm">
                {unreadCount} new
              </Badge>
            )}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Stay updated on your orders and production status
          </p>
        </div>
        <div className="w-full md:w-auto flex flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAllAsRead}
            disabled={unreadCount === 0 || markAllAsReadMutation.isPending}
            className="gap-2 text-xs sm:text-sm w-full sm:w-auto"
          >
            <CheckCheck className="h-4 w-4 flex-shrink-0" />
            <span className="hidden sm:inline">Mark all as read</span>
            <span className="sm:hidden">Mark read</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDeleteAllRead}
            disabled={notifications.filter((n) => n.is_read).length === 0 || deleteAllReadMutation.isPending}
            className="gap-2 text-xs sm:text-sm w-full sm:w-auto"
          >
            <Trash2 className="h-4 w-4 flex-shrink-0" />
            <span className="hidden sm:inline">Delete read</span>
            <span className="sm:hidden">Delete</span>
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {notifications.length === 0 ? (
          <Card>
            <CardContent className="p-8 sm:p-12 text-center">
              <Bell className="h-10 sm:h-12 w-10 sm:w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-sm sm:text-base text-muted-foreground">No notifications yet</p>
            </CardContent>
          </Card>
        ) : (
          notifications.map((notification) => {
            const Icon = getIconComponent(notification.type);
            const isSelected = selectedNotifications.has(notification.id);

            return (
              <Card
                key={notification.id}
                className={`transition-all hover:shadow-md cursor-pointer ${
                  !notification.is_read ? "border-primary bg-primary/5" : ""
                } ${isSelected ? "ring-2 ring-primary" : ""}`}
              >
                <CardContent className="p-4 sm:p-6">
                  <div className="flex gap-3 sm:gap-4">
                    <div
                      className={`flex-shrink-0 h-10 sm:h-12 w-10 sm:w-12 rounded-full ${getBgColor(
                        notification.type
                      )} flex items-center justify-center`}
                    >
                      <Icon className={`h-5 sm:h-6 w-5 sm:w-6 ${getIconColor(notification.type)}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 sm:gap-4 mb-2">
                        <h3 className="font-semibold text-sm sm:text-base flex items-center gap-2">
                          {notification.title}
                          {!notification.is_read && (
                            <span className="h-2 w-2 rounded-full bg-primary flex-shrink-0" />
                          )}
                        </h3>
                        <span className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap">
                          {formatTimeAgo(notification.created_at)}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-muted-foreground mb-3 break-words">
                        {notification.message}
                      </p>

                      {/* Display metadata if available */}
                      {notification.metadata && Object.keys(notification.metadata).length > 0 && (
                        <div className="mb-3 text-xs text-muted-foreground space-y-1">
                          {notification.metadata.order_code && (
                            <p className="break-words">Order Code: <span className="font-mono break-all">{notification.metadata.order_code}</span></p>
                          )}
                          {notification.metadata.product_name && (
                            <p className="break-words">Product: <span className="font-semibold break-words">{notification.metadata.product_name}</span></p>
                          )}
                          {notification.metadata.quantity && (
                            <p>Quantity: <span className="font-mono">{notification.metadata.quantity}</span></p>
                          )}
                          {notification.metadata.missing_components && (
                            <p className="break-words">Missing: <span className="font-mono break-all">{Array.isArray(notification.metadata.missing_components) ? notification.metadata.missing_components.join(", ") : notification.metadata.missing_components}</span></p>
                          )}
                        </div>
                      )}

                      <div className="flex flex-row gap-2">
                        {!notification.is_read && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleMarkAsRead(notification.id)}
                            disabled={markAsReadMutation.isPending}
                            className="text-xs sm:text-sm"
                          >
                            Mark as read
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive text-xs sm:text-sm"
                          onClick={() => handleDeleteNotification(notification.id)}
                          disabled={deleteNotificationMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4 mr-2 flex-shrink-0" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}