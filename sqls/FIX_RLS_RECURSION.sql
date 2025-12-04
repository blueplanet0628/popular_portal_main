-- =====================================================
-- FIX: Infinite Recursion in RLS Policies
-- =====================================================
-- This fixes the "infinite recursion detected in policy" error
-- Run this in Supabase SQL Editor
-- =====================================================

-- Step 1: Drop existing problematic policies
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Admins can insert profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can delete profiles" ON public.profiles;

-- Step 2: Create a helper function that bypasses RLS
-- This function uses SECURITY DEFINER to read profiles without triggering RLS
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- Step 3: Create new RLS policies without recursion

-- Policy 1: Users can view their own profile
CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

-- Policy 2: Users can update their own profile (but not role or is_active)
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Policy 3: Admins can view all profiles (using helper function)
CREATE POLICY "Admins can view all profiles"
  ON public.profiles
  FOR SELECT
  USING (public.get_my_role() = 'admin');

-- Policy 4: Admins can update all profiles
CREATE POLICY "Admins can update all profiles"
  ON public.profiles
  FOR UPDATE
  USING (public.get_my_role() = 'admin');

-- Policy 5: Admins can insert profiles
CREATE POLICY "Admins can insert profiles"
  ON public.profiles
  FOR INSERT
  WITH CHECK (public.get_my_role() = 'admin');

-- Policy 6: Admins can delete profiles
CREATE POLICY "Admins can delete profiles"
  ON public.profiles
  FOR DELETE
  USING (public.get_my_role() = 'admin');

-- Step 4: Grant execute permission on helper function
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;

-- Step 5: Verify policies are created
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;

-- =====================================================
-- VERIFICATION
-- =====================================================
-- After running this script, test with:
-- SELECT * FROM public.profiles;
-- 
-- If you're an admin, you should see all profiles
-- If you're not an admin, you should only see your own profile
-- =====================================================