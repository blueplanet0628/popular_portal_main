-- =====================================================
-- CRITICAL FIX: CREATE NOTIFICATIONS TABLE
-- =====================================================
-- Run this in Supabase SQL Editor to fix signup errors
-- This is the ONLY missing piece preventing user signup
-- =====================================================

-- Step 1: Create notifications table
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

-- Step 2: Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_order_id ON public.notifications(order_id);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON public.notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON public.notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);

-- Step 3: Add comments for documentation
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

-- Step 4: Enable Row Level Security
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Step 5: Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can delete their own notifications" ON public.notifications;

-- Step 6: Create RLS Policies for users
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

-- Step 7: Create update timestamp trigger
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

-- Step 8: Create trigger for admin notifications on new user signup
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

-- Step 9: Create trigger for order creation notifications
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
-- VERIFICATION QUERIES (Run these to confirm setup)
-- =====================================================

-- Query 1: Verify notifications table exists
-- SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications');

-- Query 2: Verify triggers are created
-- SELECT tgname FROM pg_trigger WHERE tgrelid = 'auth.users'::regclass;

-- Query 3: Check notifications table structure
-- SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notifications' ORDER BY ordinal_position;

-- =====================================================
-- DONE! You can now sign up users without errors
-- =====================================================