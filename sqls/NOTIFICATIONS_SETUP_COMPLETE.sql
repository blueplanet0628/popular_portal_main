-- =====================================================
-- COMPLETE NOTIFICATIONS SETUP
-- =====================================================
-- This script sets up the complete notification system.
-- Run this AFTER running NOTIFICATIONS_TABLE.sql
-- =====================================================

-- Verify that the notifications table exists
SELECT 
  EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'notifications'
  ) AS notifications_table_exists;

-- Verify that all required triggers are in place
SELECT 
  trigger_name,
  event_object_table,
  event_manipulation
FROM information_schema.triggers
WHERE trigger_schema = 'public'
AND trigger_name LIKE '%notify%'
ORDER BY trigger_name;

-- Check notification counts by type
SELECT 
  type,
  COUNT(*) as total_notifications,
  COUNT(CASE WHEN is_read = false THEN 1 END) as unread_count,
  COUNT(CASE WHEN is_read = true THEN 1 END) as read_count
FROM public.notifications
GROUP BY type
ORDER BY total_notifications DESC;

-- Check notifications per user
SELECT 
  p.email,
  p.role,
  COUNT(n.id) as total_notifications,
  COUNT(CASE WHEN n.is_read = false THEN 1 END) as unread_count
FROM public.notifications n
JOIN public.profiles p ON n.user_id = p.id
GROUP BY p.id, p.email, p.role
ORDER BY p.role, unread_count DESC;

-- Sample queries for testing

-- Get all unread notifications for current user
-- SELECT * FROM public.notifications WHERE user_id = auth.uid() AND is_read = false ORDER BY created_at DESC;

-- Get all notifications for a specific order
-- SELECT * FROM public.notifications WHERE order_id = 'ORDER_ID_HERE' ORDER BY created_at DESC;

-- Get all notifications by type
-- SELECT * FROM public.notifications WHERE type = 'order_created' ORDER BY created_at DESC;

-- Get unread notifications count using the function
-- SELECT public.get_unread_notifications_count();

-- Mark all notifications as read for current user
-- SELECT public.mark_all_notifications_as_read();

-- Delete notifications older than 30 days
-- SELECT public.delete_old_notifications(30);

-- View all unread notifications with related details
-- SELECT * FROM public.unread_notifications LIMIT 20;