import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getUnreadNotifications,
  getUnreadNotificationsCount,
  type Notification,
} from "@/lib/notification-management";
import { supabase } from "@/lib/supabase";

interface NotificationContextType {
  unreadNotifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
  refetch: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch unread notifications
  const { data: unreadNotifications = [], isLoading, refetch: refetchNotifications } = useQuery({
    queryKey: ["unread_notifications_context"],
    queryFn: getUnreadNotifications,
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  // Subscribe to real-time changes
  useEffect(() => {
    const user = supabase.auth.session?.()?.user;
    if (!user) return;

    // Set up real-time subscription
    const channel = supabase
      .channel("notifications_realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          // Refetch notifications when changes occur
          queryClient.invalidateQueries({ queryKey: ["unread_notifications_context"] });
          queryClient.invalidateQueries({ queryKey: ["notifications"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  // Update unread count
  useEffect(() => {
    setUnreadCount(unreadNotifications.length);
  }, [unreadNotifications]);

  const refetch = useCallback(async () => {
    await refetchNotifications();
  }, [refetchNotifications]);

  const value: NotificationContextType = {
    unreadNotifications,
    unreadCount,
    isLoading,
    refetch,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error("useNotifications must be used within NotificationProvider");
  }
  return context;
}