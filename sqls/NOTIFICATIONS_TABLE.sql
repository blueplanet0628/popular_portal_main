-- =====================================================
-- NOTIFICATIONS TABLE AND MANAGEMENT
-- =====================================================
-- This script creates the notifications system that automatically
-- generates notifications for:
-- 1. Admin: New user registration, order creation, order status changes, missing components
-- 2. PM: Order creation, order status changes, missing components
-- 3. Customer: Their own order creation, order status changes, missing components
-- =====================================================

-- Create notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- User who receives the notification
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Notification type
  type TEXT NOT NULL CHECK (type IN (
    'user_registered',
    'order_created',
    'order_status_pending',
    'order_status_approved',
    'order_status_in_production',
    'order_status_completed',
    'order_status_cancelled',
    'missing_component_created'
  )),
  
  -- Related order (nullable for user_registered notifications)
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  
  -- Notification content
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  
  -- Read status
  is_read BOOLEAN DEFAULT false,
  
  -- Additional metadata (e.g., user details, order details, etc.)
  metadata JSONB DEFAULT '{}'::jsonb,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_order_id ON public.notifications(order_id);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON public.notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON public.notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);

-- Add comments for documentation
COMMENT ON TABLE public.notifications IS 'Notifications system for all user roles with automatic event triggers';
COMMENT ON COLUMN public.notifications.id IS 'Unique identifier for the notification';
COMMENT ON COLUMN public.notifications.user_id IS 'User who receives the notification';
COMMENT ON COLUMN public.notifications.type IS 'Type of notification event';
COMMENT ON COLUMN public.notifications.order_id IS 'Related order (nullable)';
COMMENT ON COLUMN public.notifications.title IS 'Notification title';
COMMENT ON COLUMN public.notifications.message IS 'Notification message';
COMMENT ON COLUMN public.notifications.is_read IS 'Whether the notification has been read';
COMMENT ON COLUMN public.notifications.metadata IS 'Additional metadata in JSON format';
COMMENT ON COLUMN public.notifications.created_at IS 'Notification creation timestamp';
COMMENT ON COLUMN public.notifications.updated_at IS 'Notification last update timestamp';

-- Enable Row Level Security
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can delete their own notifications" ON public.notifications;

-- RLS Policies for users
-- Users can view their own notifications
CREATE POLICY "Users can view their own notifications"
  ON public.notifications
  FOR SELECT
  USING (user_id = auth.uid());

-- Users can update their own notifications (mark as read)
CREATE POLICY "Users can update their own notifications"
  ON public.notifications
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Users can delete their own notifications
CREATE POLICY "Users can delete their own notifications"
  ON public.notifications
  FOR DELETE
  USING (user_id = auth.uid());

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION public.handle_notifications_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_notifications_updated ON public.notifications;
CREATE TRIGGER on_notifications_updated
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_notifications_updated_at();

-- =====================================================
-- TRIGGER 1: NOTIFY ADMINS ON NEW USER REGISTRATION
-- =====================================================
-- When a new user is registered, create a notification for all admins
CREATE OR REPLACE FUNCTION public.notify_admin_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  admin_record RECORD;
  user_email TEXT;
  user_role TEXT;
BEGIN
  -- Get the newly created user's email and role
  user_email := NEW.email;
  user_role := COALESCE(NEW.raw_user_meta_data->>'role', 'customer');
  
  -- Get all admin users
  FOR admin_record IN
    SELECT id FROM public.profiles WHERE role = 'admin'
  LOOP
    -- Create notification for each admin
    INSERT INTO public.notifications (
      user_id,
      type,
      title,
      message,
      metadata
    )
    VALUES (
      admin_record.id,
      'user_registered',
      'New User Registration',
      'A new ' || user_role || ' has registered: ' || user_email,
      jsonb_build_object(
        'new_user_email', user_email,
        'new_user_role', user_role,
        'new_user_id', NEW.id
      )
    );
  END LOOP;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_notify_admin ON auth.users;
CREATE TRIGGER on_auth_user_created_notify_admin
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_admin_new_user();

-- =====================================================
-- TRIGGER 2: NOTIFY ON NEW ORDER CREATION
-- =====================================================
-- When a new order is created:
-- - Notify all admins
-- - Notify all PMs
-- - Notify the customer who placed the order
CREATE OR REPLACE FUNCTION public.notify_on_order_created()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  customer_email TEXT;
  product_name TEXT;
  admin_record RECORD;
  pm_record RECORD;
BEGIN
  -- Get customer email and product name
  SELECT p.email, prod.product_name INTO customer_email, product_name
  FROM public.profiles p
  LEFT JOIN public.products prod ON NEW.product_id = prod.id
  WHERE p.id = NEW.customer_id;
  
  -- Notify all admins
  FOR admin_record IN
    SELECT id FROM public.profiles WHERE role = 'admin'
  LOOP
    INSERT INTO public.notifications (
      user_id,
      type,
      order_id,
      title,
      message,
      metadata
    )
    VALUES (
      admin_record.id,
      'order_created',
      NEW.id,
      'New Order Created',
      'Order ' || COALESCE(NEW.order_code, NEW.id::text) || ' (' || COALESCE(product_name, 'Product') || ') has been created by ' || COALESCE(customer_email, 'Customer'),
      jsonb_build_object(
        'order_code', NEW.order_code,
        'product_name', product_name,
        'customer_email', customer_email,
        'quantity', NEW.quantity,
        'delivery_date', NEW.delivery_date
      )
    );
  END LOOP;
  
  -- Notify all PMs
  FOR pm_record IN
    SELECT id FROM public.profiles WHERE role = 'pm'
  LOOP
    INSERT INTO public.notifications (
      user_id,
      type,
      order_id,
      title,
      message,
      metadata
    )
    VALUES (
      pm_record.id,
      'order_created',
      NEW.id,
      'New Order Created',
      'Order ' || COALESCE(NEW.order_code, NEW.id::text) || ' (' || COALESCE(product_name, 'Product') || ') has been created by ' || COALESCE(customer_email, 'Customer'),
      jsonb_build_object(
        'order_code', NEW.order_code,
        'product_name', product_name,
        'customer_email', customer_email,
        'quantity', NEW.quantity,
        'delivery_date', NEW.delivery_date
      )
    );
  END LOOP;
  
  -- Notify the customer
  INSERT INTO public.notifications (
    user_id,
    type,
    order_id,
    title,
    message,
    metadata
  )
  VALUES (
    NEW.customer_id,
    'order_created',
    NEW.id,
    'Order Created Successfully',
    'Your order ' || COALESCE(NEW.order_code, NEW.id::text) || ' (' || COALESCE(product_name, 'Product') || ') for ' || NEW.quantity || ' units has been created',
    jsonb_build_object(
      'order_code', NEW.order_code,
      'product_name', product_name,
      'quantity', NEW.quantity,
      'delivery_date', NEW.delivery_date
    )
  );
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_order_created_notify ON public.orders;
CREATE TRIGGER on_order_created_notify
  AFTER INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_order_created();

-- =====================================================
-- TRIGGER 3: NOTIFY ON ORDER STATUS CHANGE
-- =====================================================
-- When an order status is updated:
-- - Notify all admins
-- - Notify all PMs
-- - Notify the customer
CREATE OR REPLACE FUNCTION public.notify_on_order_status_change()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  customer_email TEXT;
  product_name TEXT;
  admin_record RECORD;
  pm_record RECORD;
  notification_type TEXT;
  status_display TEXT;
BEGIN
  -- Only trigger if status has changed
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;
  
  -- Get customer email and product name
  SELECT p.email, prod.product_name INTO customer_email, product_name
  FROM public.profiles p
  LEFT JOIN public.products prod ON NEW.product_id = prod.id
  WHERE p.id = NEW.customer_id;
  
  -- Determine notification type and status display text
  CASE NEW.status
    WHEN 'pending' THEN
      notification_type := 'order_status_pending';
      status_display := 'Pending';
    WHEN 'approved' THEN
      notification_type := 'order_status_approved';
      status_display := 'Approved';
    WHEN 'in_production' THEN
      notification_type := 'order_status_in_production';
      status_display := 'In Production';
    WHEN 'completed' THEN
      notification_type := 'order_status_completed';
      status_display := 'Completed';
    WHEN 'cancelled' THEN
      notification_type := 'order_status_cancelled';
      status_display := 'Cancelled';
    ELSE
      notification_type := 'order_created';
      status_display := NEW.status;
  END CASE;
  
  -- Notify all admins
  FOR admin_record IN
    SELECT id FROM public.profiles WHERE role = 'admin'
  LOOP
    INSERT INTO public.notifications (
      user_id,
      type,
      order_id,
      title,
      message,
      metadata
    )
    VALUES (
      admin_record.id,
      notification_type,
      NEW.id,
      'Order Status Updated',
      'Order ' || COALESCE(NEW.order_code, NEW.id::text) || ' (' || COALESCE(product_name, 'Product') || ') status changed to: ' || status_display,
      jsonb_build_object(
        'order_code', NEW.order_code,
        'product_name', product_name,
        'old_status', OLD.status,
        'new_status', NEW.status,
        'customer_email', customer_email
      )
    );
  END LOOP;
  
  -- Notify all PMs
  FOR pm_record IN
    SELECT id FROM public.profiles WHERE role = 'pm'
  LOOP
    INSERT INTO public.notifications (
      user_id,
      type,
      order_id,
      title,
      message,
      metadata
    )
    VALUES (
      pm_record.id,
      notification_type,
      NEW.id,
      'Order Status Updated',
      'Order ' || COALESCE(NEW.order_code, NEW.id::text) || ' (' || COALESCE(product_name, 'Product') || ') status changed to: ' || status_display,
      jsonb_build_object(
        'order_code', NEW.order_code,
        'product_name', product_name,
        'old_status', OLD.status,
        'new_status', NEW.status,
        'customer_email', customer_email
      )
    );
  END LOOP;
  
  -- Notify the customer
  INSERT INTO public.notifications (
    user_id,
    type,
    order_id,
    title,
    message,
    metadata
  )
  VALUES (
    NEW.customer_id,
    notification_type,
    NEW.id,
    'Your Order Status Updated',
    'Your order ' || COALESCE(NEW.order_code, NEW.id::text) || ' (' || COALESCE(product_name, 'Product') || ') status is now: ' || status_display,
    jsonb_build_object(
      'order_code', NEW.order_code,
      'product_name', product_name,
      'old_status', OLD.status,
      'new_status', NEW.status
    )
  );
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_order_status_change_notify ON public.orders;
CREATE TRIGGER on_order_status_change_notify
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_order_status_change();

-- =====================================================
-- TRIGGER 4: NOTIFY ON MISSING COMPONENTS CHANGE
-- =====================================================
-- When missing components are added/updated:
-- - Notify all admins
-- - Notify all PMs
-- - Notify the customer
CREATE OR REPLACE FUNCTION public.notify_on_missing_components_change()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  customer_email TEXT;
  product_name TEXT;
  admin_record RECORD;
  pm_record RECORD;
  components_text TEXT;
BEGIN
  -- Only trigger if missing_components has changed and is not null
  IF NEW.missing_components IS NOT DISTINCT FROM OLD.missing_components THEN
    RETURN NEW;
  END IF;
  
  -- Check if components were added (new components exist and old didn't, or new has more than old)
  IF (OLD.missing_components IS NULL OR array_length(OLD.missing_components, 1) = 0) AND 
     NEW.missing_components IS NOT NULL AND array_length(NEW.missing_components, 1) > 0 THEN
    
    -- Get customer email and product name
    SELECT p.email, prod.product_name INTO customer_email, product_name
    FROM public.profiles p
    LEFT JOIN public.products prod ON NEW.product_id = prod.id
    WHERE p.id = NEW.customer_id;
    
    -- Format components text
    components_text := array_to_string(NEW.missing_components, ', ');
    
    -- Notify all admins
    FOR admin_record IN
      SELECT id FROM public.profiles WHERE role = 'admin'
    LOOP
      INSERT INTO public.notifications (
        user_id,
        type,
        order_id,
        title,
        message,
        metadata
      )
      VALUES (
        admin_record.id,
        'missing_component_created',
        NEW.id,
        'Missing Components Alert',
        'Order ' || COALESCE(NEW.order_code, NEW.id::text) || ' (' || COALESCE(product_name, 'Product') || ') has missing components: ' || components_text,
        jsonb_build_object(
          'order_code', NEW.order_code,
          'product_name', product_name,
          'missing_components', NEW.missing_components,
          'customer_email', customer_email
        )
      );
    END LOOP;
    
    -- Notify all PMs
    FOR pm_record IN
      SELECT id FROM public.profiles WHERE role = 'pm'
    LOOP
      INSERT INTO public.notifications (
        user_id,
        type,
        order_id,
        title,
        message,
        metadata
      )
      VALUES (
        pm_record.id,
        'missing_component_created',
        NEW.id,
        'Missing Components Alert',
        'Order ' || COALESCE(NEW.order_code, NEW.id::text) || ' (' || COALESCE(product_name, 'Product') || ') has missing components: ' || components_text,
        jsonb_build_object(
          'order_code', NEW.order_code,
          'product_name', product_name,
          'missing_components', NEW.missing_components,
          'customer_email', customer_email
        )
      );
    END LOOP;
    
    -- Notify the customer
    INSERT INTO public.notifications (
      user_id,
      type,
      order_id,
      title,
      message,
      metadata
    )
    VALUES (
      NEW.customer_id,
      'missing_component_created',
      NEW.id,
      'Your Order Has Missing Components',
      'Your order ' || COALESCE(NEW.order_code, NEW.id::text) || ' (' || COALESCE(product_name, 'Product') || ') is delayed due to missing components: ' || components_text,
      jsonb_build_object(
        'order_code', NEW.order_code,
        'product_name', product_name,
        'missing_components', NEW.missing_components
      )
    );
  END IF;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_missing_components_change_notify ON public.orders;
CREATE TRIGGER on_missing_components_change_notify
  AFTER UPDATE OF missing_components ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_missing_components_change();

-- =====================================================
-- HELPER FUNCTIONS FOR NOTIFICATION MANAGEMENT
-- =====================================================

-- Get unread notifications count for a user
CREATE OR REPLACE FUNCTION public.get_unread_notifications_count()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN (
    SELECT COUNT(*) FROM public.notifications
    WHERE user_id = auth.uid() AND is_read = false
  );
END;
$$;

-- Mark all notifications as read for current user
CREATE OR REPLACE FUNCTION public.mark_all_notifications_as_read()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  UPDATE public.notifications
  SET is_read = true
  WHERE user_id = auth.uid() AND is_read = false;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

-- Delete old notifications (older than specified days)
CREATE OR REPLACE FUNCTION public.delete_old_notifications(days_old INTEGER DEFAULT 30)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.notifications
  WHERE created_at < NOW() - INTERVAL '1 day' * days_old;
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

-- Create a view for unread notifications
CREATE OR REPLACE VIEW public.unread_notifications AS
SELECT 
  n.*,
  p.contact_name as customer_name,
  p.email as customer_email,
  o.order_code
FROM public.notifications n
LEFT JOIN public.profiles p ON n.metadata->>'customer_id' = p.id::text
LEFT JOIN public.orders o ON n.order_id = o.id
WHERE n.is_read = false
ORDER BY n.created_at DESC;

COMMENT ON VIEW public.unread_notifications IS 'View of all unread notifications with related customer and order information';

-- Grant access to the view
GRANT SELECT ON public.unread_notifications TO authenticated;