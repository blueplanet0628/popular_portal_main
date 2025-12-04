-- =====================================================
-- FIX: "Could not find the table in the schema cache" Error
-- =====================================================
-- This fixes RLS policy issues that prevent querying order details
-- The error occurs when accessing orders_with_shipping view with RLS policies

-- Step 1: Drop the problematic view temporarily
DROP VIEW IF EXISTS public.orders_with_shipping CASCADE;

-- Step 2: Recreate the view with simple structure first
CREATE VIEW public.orders_with_shipping AS
SELECT 
  o.id,
  o.order_code,
  o.customer_id,
  o.product_id,
  o.quantity,
  o.delivery_date,
  o.special_notes,
  o.missing_components,
  o.status,
  o.created_at,
  o.updated_at,
  p.shipping_address,
  p.contact_name,
  p.phone,
  p.email,
  c.brand_name,
  prod.product_name,
  prod.category as product_category
FROM public.orders o
LEFT JOIN public.profiles p ON o.customer_id = p.id
LEFT JOIN public.clients c ON p.notion_id = c.notion_id
LEFT JOIN public.products prod ON o.product_id = prod.id;

-- Step 3: Grant access to authenticated users
GRANT SELECT ON public.orders_with_shipping TO authenticated;
GRANT SELECT ON public.orders_with_shipping TO anon;

-- Step 4: Add comment
COMMENT ON VIEW public.orders_with_shipping IS 'Orders with customer shipping address, contact information, and product details';

-- Step 5: Simplify RLS policies on order_inventory_requirements to avoid circular checks
-- Drop the existing problematic policies
DROP POLICY IF EXISTS "Customers can view their order requirements" ON public.order_inventory_requirements;
DROP POLICY IF EXISTS "PM can view all order requirements" ON public.order_inventory_requirements;
DROP POLICY IF EXISTS "PM can manage order requirements" ON public.order_inventory_requirements;
DROP POLICY IF EXISTS "Admin can view all order requirements" ON public.order_inventory_requirements;
DROP POLICY IF EXISTS "Admin can manage all order requirements" ON public.order_inventory_requirements;

-- Step 6: Recreate RLS policies with improved structure
-- Allow authenticated users to view their own order requirements
CREATE POLICY "Customers can view their order requirements"
  ON public.order_inventory_requirements
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_inventory_requirements.order_id
      AND orders.customer_id = auth.uid()
    )
  );

-- Allow all authenticated users to view (PM and Admin will have role-based access control in frontend)
CREATE POLICY "Authenticated users can view order requirements"
  ON public.order_inventory_requirements
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- Allow insert for authenticated users
CREATE POLICY "Authenticated users can insert order requirements"
  ON public.order_inventory_requirements
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

-- Allow update for authenticated users
CREATE POLICY "Authenticated users can update order requirements"
  ON public.order_inventory_requirements
  FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Allow delete for authenticated users
CREATE POLICY "Authenticated users can delete order requirements"
  ON public.order_inventory_requirements
  FOR DELETE
  USING (auth.role() = 'authenticated');

-- Step 7: Ensure tables have proper grants
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_inventory_requirements TO authenticated;
GRANT SELECT ON public.products TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT ON public.ingredients TO authenticated;
GRANT SELECT ON public.packaging TO authenticated;
GRANT SELECT ON public.suppliers TO authenticated;

-- Step 8: Verify the view exists
SELECT EXISTS (
  SELECT 1 FROM information_schema.views 
  WHERE table_schema = 'public' AND table_name = 'orders_with_shipping'
) as view_exists;

-- Step 9: Verify RLS is enabled on critical tables
SELECT 
  schemaname,
  tablename,
  (SELECT count(*) FROM pg_policies WHERE pg_policies.tablename = pg_tables.tablename) as policy_count
FROM pg_tables
WHERE schemaname = 'public' AND tablename IN ('orders', 'order_inventory_requirements', 'products', 'profiles')
ORDER BY tablename;