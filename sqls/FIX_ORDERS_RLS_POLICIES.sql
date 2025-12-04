-- =====================================================
-- FIX ORDERS TABLE RLS POLICIES
-- =====================================================
-- Issue: The RLS policies on the orders table were checking the profiles table
-- without SECURITY DEFINER, which caused them to be blocked by the profiles table's own RLS.
-- This prevented admin/PM from viewing orders.
-- 
-- Solution: Use the get_user_role() SECURITY DEFINER function instead of direct SELECT
-- =====================================================

-- Drop existing PM and Admin policies that use direct SELECT
DROP POLICY IF EXISTS "PM can view all orders" ON public.orders;
DROP POLICY IF EXISTS "PM can update orders" ON public.orders;
DROP POLICY IF EXISTS "Admin can view all orders" ON public.orders;
DROP POLICY IF EXISTS "Admin can manage all orders" ON public.orders;

-- RLS Policies for Production Managers (using SECURITY DEFINER function)
-- PM can view all orders
CREATE POLICY "PM can view all orders"
  ON public.orders
  FOR SELECT
  USING (
    public.get_user_role() = 'pm'
  );

-- PM can update orders (except delete)
CREATE POLICY "PM can update orders"
  ON public.orders
  FOR UPDATE
  USING (
    public.get_user_role() = 'pm'
  );

-- RLS Policies for Admins (using SECURITY DEFINER function)
-- Admin can view all orders
CREATE POLICY "Admin can view all orders"
  ON public.orders
  FOR SELECT
  USING (
    public.get_user_role() = 'admin'
  );

-- Admin can manage all orders (insert, update, delete)
CREATE POLICY "Admin can manage all orders"
  ON public.orders
  FOR ALL
  USING (
    public.get_user_role() = 'admin'
  );

-- =====================================================
-- Explanation of the fix:
-- =====================================================
-- The get_user_role() function is marked with SECURITY DEFINER, which means it runs
-- with the permissions of the function owner (usually the database creator) rather than
-- the calling user. This allows it to bypass RLS policies on the profiles table.
-- 
-- The function first tries to get the role from JWT claims (faster), and falls back to
-- querying the profiles table if needed. This is the correct way to check user roles
-- in RLS policies without causing infinite recursion or RLS blocking issues.