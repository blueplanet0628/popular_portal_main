import { supabase } from "./supabase";

/**
 * Notification types
 */
export type NotificationType = 
  | 'user_registered'
  | 'order_created'
  | 'order_status_pending'
  | 'order_status_approved'
  | 'order_status_in_production'
  | 'order_status_completed'
  | 'order_status_cancelled'
  | 'missing_component_created';

/**
 * Notification interface
 */
export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  order_id: string | null;
  title: string;
  message: string;
  is_read: boolean;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

/**
 * Notification with related data
 */
export interface NotificationWithDetails extends Notification {
  customer_name?: string | null;
  customer_email?: string | null;
  order_code?: string | null;
}

/**
 * Get all notifications for current user
 */
export async function getNotifications(): Promise<Notification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get unread notifications for current user
 */
export async function getUnreadNotifications(): Promise<Notification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("is_read", false)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get unread notifications count
 */
export async function getUnreadNotificationsCount(): Promise<number> {
  const { count, error } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("is_read", false);

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

/**
 * Get notifications for a specific order
 */
export async function getNotificationsByOrderId(orderId: string): Promise<Notification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get notifications by type
 */
export async function getNotificationsByType(type: NotificationType): Promise<Notification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("type", type)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Mark a notification as read
 */
export async function markNotificationAsRead(notificationId: string): Promise<Notification> {
  const { data, error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Mark all notifications as read for current user
 */
export async function markAllNotificationsAsRead(): Promise<number> {
  const { count, error } = await supabase
    .rpc("mark_all_notifications_as_read");

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

/**
 * Mark a notification as unread
 */
export async function markNotificationAsUnread(notificationId: string): Promise<Notification> {
  const { data, error } = await supabase
    .from("notifications")
    .update({ is_read: false })
    .eq("id", notificationId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Delete a notification
 */
export async function deleteNotification(notificationId: string): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", notificationId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Delete multiple notifications
 */
export async function deleteNotifications(notificationIds: string[]): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .delete()
    .in("id", notificationIds);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Delete all read notifications
 */
export async function deleteAllReadNotifications(): Promise<number> {
  const { count, error } = await supabase
    .from("notifications")
    .delete()
    .eq("is_read", true);

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

/**
 * Get notifications with pagination
 */
export async function getNotificationsWithPagination(
  page: number = 1,
  limit: number = 20
): Promise<{ data: Notification[]; total: number }> {
  const offset = (page - 1) * limit;

  const { data, count, error } = await supabase
    .from("notifications")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw new Error(error.message);
  }

  return {
    data: data || [],
    total: count || 0,
  };
}

/**
 * Get notification details with related information
 */
export async function getNotificationWithDetails(
  notificationId: string
): Promise<NotificationWithDetails | null> {
  const { data, error } = await supabase
    .from("unread_notifications")
    .select("*")
    .eq("id", notificationId)
    .single();

  if (error && error.code !== "PGRST116") {
    throw new Error(error.message);
  }

  // If not found in unread_notifications view, try to get from main table
  if (!data) {
    const { data: mainData, error: mainError } = await supabase
      .from("notifications")
      .select("*")
      .eq("id", notificationId)
      .single();

    if (mainError) {
      throw new Error(mainError.message);
    }

    return mainData as NotificationWithDetails;
  }

  return data as NotificationWithDetails;
}

/**
 * Subscribe to notifications in real-time (for current user)
 */
export function subscribeToNotifications(
  callback: (notification: Notification) => void
): () => void {
  const subscription = supabase
    .channel("notifications_channel")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${supabase.auth.session?.()?.user?.id}`,
      },
      (payload) => {
        if (payload.new) {
          callback(payload.new as Notification);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(subscription);
  };
}

/**
 * Get notification type display name
 */
export function getNotificationTypeDisplayName(type: NotificationType): string {
  const typeNames: Record<NotificationType, string> = {
    user_registered: "New User Registration",
    order_created: "Order Created",
    order_status_pending: "Order Pending",
    order_status_approved: "Order Approved",
    order_status_in_production: "In Production",
    order_status_completed: "Order Completed",
    order_status_cancelled: "Order Cancelled",
    missing_component_created: "Missing Components",
  };

  return typeNames[type] || type;
}

/**
 * Get notification type severity
 */
export function getNotificationTypeSeverity(
  type: NotificationType
): "success" | "warning" | "info" | "error" {
  switch (type) {
    case "order_status_completed":
      return "success";
    case "missing_component_created":
    case "order_status_cancelled":
      return "warning";
    case "user_registered":
    case "order_created":
    case "order_status_pending":
    case "order_status_approved":
    case "order_status_in_production":
      return "info";
    default:
      return "info";
  }
}

/**
 * Get notification icon type
 */
export function getNotificationIconType(
  type: NotificationType
): "bell" | "package" | "alertTriangle" | "checkCircle" | "clock" | "truck" | "fileText" {
  switch (type) {
    case "user_registered":
      return "fileText";
    case "order_created":
      return "package";
    case "order_status_pending":
      return "clock";
    case "order_status_approved":
      return "checkCircle";
    case "order_status_in_production":
      return "truck";
    case "order_status_completed":
      return "checkCircle";
    case "order_status_cancelled":
      return "alertTriangle";
    case "missing_component_created":
      return "alertTriangle";
    default:
      return "bell";
  }
}

/**
 * Format time ago string
 */
export function formatTimeAgo(date: string): string {
  const now = new Date();
  const createdDate = new Date(date);
  const diffMs = now.getTime() - createdDate.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? "s" : ""} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;

  return createdDate.toLocaleDateString();
}