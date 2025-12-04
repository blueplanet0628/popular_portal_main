-- =====================================================
-- COMPLETE SUPABASE SETUP FOR PUROLEA PORTAL
-- =====================================================
-- This file contains all SQL scripts combined for easy deployment
-- Run this entire file in Supabase SQL Editor to set up everything
-- =====================================================
-- 
-- BEFORE RUNNING:
-- 1. Enable Email Authentication in Supabase Dashboard
-- 2. Configure Site URL and Redirect URLs
-- 3. Set up email templates (optional)
-- 
-- AFTER RUNNING:
-- 1. Verify installation with queries at the end
-- 2. Create test users via Dashboard or application
-- 3. Test authentication flow
-- =====================================================

-- =====================================================
-- SECTION 1: PROFILES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'pm', 'admin')),
  company_name TEXT,
  contact_name TEXT,
  phone TEXT,
  shipping_address TEXT,
  avatar_url TEXT,
  is_active BOOLEAN DEFAULT true,
  email_verified BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);

COMMENT ON TABLE public.profiles IS 'Extended user profile information linked to auth.users';
COMMENT ON COLUMN public.profiles.id IS 'References auth.users.id';
COMMENT ON COLUMN public.profiles.role IS 'User role: customer, pm (production manager), or admin';
COMMENT ON COLUMN public.profiles.company_name IS 'Company name from signup form';
COMMENT ON COLUMN public.profiles.contact_name IS 'Full name of the contact person';
COMMENT ON COLUMN public.profiles.phone IS 'Contact phone number';
COMMENT ON COLUMN public.profiles.shipping_address IS 'Shipping address (required for customers)';
COMMENT ON COLUMN public.profiles.is_active IS 'Whether the user account is active';
COMMENT ON COLUMN public.profiles.email_verified IS 'Whether the email has been verified';

-- =====================================================
-- SECTION 2: ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by authenticated users" ON public.profiles;

CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON public.profiles
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can update all profiles"
  ON public.profiles
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Public profiles are viewable by authenticated users"
  ON public.profiles
  FOR SELECT
  USING (
    auth.role() = 'authenticated' AND is_active = true
  );

-- =====================================================
-- SECTION 3: TRIGGERS AND FUNCTIONS
-- =====================================================

-- Function: Create profile on user signup
-- Also enforces the "only 1 admin" rule
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  user_role TEXT;
  admin_count INTEGER;
BEGIN
  -- Get the role from metadata
  user_role := COALESCE(NEW.raw_user_meta_data->>'role', 'customer');
  
  -- Check if trying to create an admin when one already exists
  IF user_role = 'admin' THEN
    SELECT COUNT(*) INTO admin_count
    FROM public.profiles
    WHERE role = 'admin';
    
    IF admin_count > 0 THEN
      RAISE EXCEPTION 'Only one administrator is allowed in the system';
    END IF;
  END IF;

  INSERT INTO public.profiles (
    id,
    email,
    role,
    company_name,
    contact_name,
    phone,
    shipping_address,
    email_verified
  )
  VALUES (
    NEW.id,
    NEW.email,
    user_role,
    NEW.raw_user_meta_data->>'companyName',
    NEW.raw_user_meta_data->>'contactName',
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'shippingAddress',
    NEW.email_confirmed_at IS NOT NULL
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Function: Update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_updated ON public.profiles;
CREATE TRIGGER on_profile_updated
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Function: Sync email verification status
CREATE OR REPLACE FUNCTION public.handle_email_verification()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL THEN
    UPDATE public.profiles
    SET email_verified = true
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_user_email_verified ON auth.users;
CREATE TRIGGER on_user_email_verified
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  WHEN (NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL)
  EXECUTE FUNCTION public.handle_email_verification();

-- =====================================================
-- SECTION 4: HELPER FUNCTIONS
-- =====================================================

-- Get current user's role
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role TEXT;
BEGIN
  SELECT role INTO user_role
  FROM public.profiles
  WHERE id = auth.uid();
  
  RETURN user_role;
END;
$$;

-- Check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$;

-- Check if current user is production manager
CREATE OR REPLACE FUNCTION public.is_pm()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'pm'
  );
END;
$$;

-- Check if current user is customer
CREATE OR REPLACE FUNCTION public.is_customer()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'customer'
  );
END;
$$;

-- Check if user has specific role
CREATE OR REPLACE FUNCTION public.has_role(required_role TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = required_role
  );
END;
$$;

-- Get user profile by ID (for admins)
CREATE OR REPLACE FUNCTION public.get_user_profile(user_id UUID)
RETURNS TABLE (
  id UUID,
  email TEXT,
  role TEXT,
  company_name TEXT,
  contact_name TEXT,
  phone TEXT,
  shipping_address TEXT,
  avatar_url TEXT,
  is_active BOOLEAN,
  email_verified BOOLEAN,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() AND auth.uid() != user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT 
    p.id,
    p.email,
    p.role,
    p.company_name,
    p.contact_name,
    p.phone,
    p.shipping_address,
    p.avatar_url,
    p.is_active,
    p.email_verified,
    p.created_at,
    p.updated_at
  FROM public.profiles p
  WHERE p.id = user_id;
END;
$$;

-- Update user role (admin only)
CREATE OR REPLACE FUNCTION public.update_user_role(
  user_id UUID,
  new_role TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_count INTEGER;
  current_role TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can update user roles';
  END IF;

  IF new_role NOT IN ('customer', 'pm', 'admin') THEN
    RAISE EXCEPTION 'Invalid role. Must be customer, pm, or admin';
  END IF;

  -- Get current role
  SELECT role INTO current_role
  FROM public.profiles
  WHERE id = user_id;

  -- Check if trying to promote to admin when one already exists
  IF new_role = 'admin' AND current_role != 'admin' THEN
    SELECT COUNT(*) INTO admin_count
    FROM public.profiles
    WHERE role = 'admin';
    
    IF admin_count > 0 THEN
      RAISE EXCEPTION 'Only one administrator is allowed in the system';
    END IF;
  END IF;

  UPDATE public.profiles
  SET role = new_role
  WHERE id = user_id;

  UPDATE auth.users
  SET raw_user_meta_data = 
    COALESCE(raw_user_meta_data, '{}'::jsonb) || 
    jsonb_build_object('role', new_role)
  WHERE id = user_id;

  RETURN FOUND;
END;
$$;

-- Deactivate user account (admin only)
CREATE OR REPLACE FUNCTION public.deactivate_user(user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can deactivate users';
  END IF;

  IF user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot deactivate your own account';
  END IF;

  UPDATE public.profiles
  SET is_active = false
  WHERE id = user_id;

  RETURN FOUND;
END;
$$;

-- Activate user account (admin only)
CREATE OR REPLACE FUNCTION public.activate_user(user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can activate users';
  END IF;

  UPDATE public.profiles
  SET is_active = true
  WHERE id = user_id;

  RETURN FOUND;
END;
$$;

-- =====================================================
-- SECTION 5: VIEWS
-- =====================================================

-- All users with their profile information (admin only)
CREATE OR REPLACE VIEW public.users_overview AS
SELECT 
  p.id,
  p.email,
  p.role,
  p.company_name,
  p.contact_name,
  p.phone,
  p.shipping_address,
  p.is_active,
  p.email_verified,
  p.created_at,
  p.updated_at,
  au.last_sign_in_at,
  au.email_confirmed_at
FROM public.profiles p
LEFT JOIN auth.users au ON p.id = au.id
WHERE public.is_admin()
ORDER BY p.created_at DESC;

-- Active customers
CREATE OR REPLACE VIEW public.active_customers AS
SELECT 
  p.id,
  p.email,
  p.company_name,
  p.contact_name,
  p.phone,
  p.shipping_address,
  p.created_at
FROM public.profiles p
WHERE 
  p.role = 'customer' 
  AND p.is_active = true
  AND (public.is_admin() OR public.is_pm())
ORDER BY p.company_name;

-- Production managers
CREATE OR REPLACE VIEW public.production_managers AS
SELECT 
  p.id,
  p.email,
  p.contact_name,
  p.phone,
  p.is_active,
  p.created_at
FROM public.profiles p
WHERE 
  p.role = 'pm'
  AND public.is_admin()
ORDER BY p.contact_name;

-- Current user profile
CREATE OR REPLACE VIEW public.my_profile AS
SELECT 
  p.id,
  p.email,
  p.role,
  p.company_name,
  p.contact_name,
  p.phone,
  p.shipping_address,
  p.avatar_url,
  p.is_active,
  p.email_verified,
  p.created_at,
  p.updated_at
FROM public.profiles p
WHERE p.id = auth.uid();

-- =====================================================
-- SECTION 6: VERIFICATION
-- =====================================================

DO $$
DECLARE
  table_exists BOOLEAN;
  trigger_count INTEGER;
  function_count INTEGER;
  view_count INTEGER;
  policy_count INTEGER;
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE '=================================';
  RAISE NOTICE 'INSTALLATION VERIFICATION';
  RAISE NOTICE '=================================';
  RAISE NOTICE '';

  -- Check if profiles table exists
  SELECT EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'profiles'
  ) INTO table_exists;
  
  IF NOT table_exists THEN
    RAISE NOTICE '❌ profiles table not found';
  ELSE
    RAISE NOTICE '✅ profiles table exists';
  END IF;

  -- Check triggers
  SELECT COUNT(*) INTO trigger_count
  FROM information_schema.triggers
  WHERE trigger_schema = 'public'
  AND trigger_name IN (
    'on_auth_user_created',
    'on_profile_updated',
    'on_user_email_verified'
  );
  
  RAISE NOTICE '✅ Found % triggers (expected 3)', trigger_count;

  -- Check functions
  SELECT COUNT(*) INTO function_count
  FROM information_schema.routines
  WHERE routine_schema = 'public'
  AND routine_name IN (
    'handle_new_user',
    'handle_updated_at',
    'handle_email_verification',
    'get_user_role',
    'is_admin',
    'is_pm',
    'is_customer',
    'has_role',
    'get_user_profile',
    'update_user_role',
    'deactivate_user',
    'activate_user'
  );
  
  RAISE NOTICE '✅ Found % functions (expected 12)', function_count;

  -- Check views
  SELECT COUNT(*) INTO view_count
  FROM information_schema.views
  WHERE table_schema = 'public'
  AND table_name IN (
    'users_overview',
    'active_customers',
    'production_managers',
    'my_profile'
  );
  
  RAISE NOTICE '✅ Found % views (expected 4)', view_count;

  -- Check RLS
  IF EXISTS (
    SELECT FROM pg_tables 
    WHERE schemaname = 'public' 
    AND tablename = 'profiles' 
    AND rowsecurity = true
  ) THEN
    RAISE NOTICE '✅ Row Level Security is enabled';
  ELSE
    RAISE NOTICE '❌ Row Level Security is NOT enabled';
  END IF;

  -- Check policies
  SELECT COUNT(*) INTO policy_count
  FROM pg_policies
  WHERE tablename = 'profiles';
  
  RAISE NOTICE '✅ Found % RLS policies (expected 5)', policy_count;

  RAISE NOTICE '';
  RAISE NOTICE '=================================';
  RAISE NOTICE 'Setup verification complete!';
  RAISE NOTICE '=================================';
  RAISE NOTICE '';
  RAISE NOTICE 'NEXT STEPS:';
  RAISE NOTICE '1. Create test users via Supabase Dashboard or application';
  RAISE NOTICE '2. Test authentication flow';
  RAISE NOTICE '3. Verify RLS policies are working';
  RAISE NOTICE '';
END $$;

-- =====================================================
-- USEFUL QUERIES FOR TESTING
-- =====================================================

-- Uncomment and run these queries after creating test users:

-- View all profiles
-- SELECT * FROM public.profiles;

-- View your own profile
-- SELECT * FROM public.my_profile;

-- Test role checking functions
-- SELECT public.get_user_role();
-- SELECT public.is_admin();
-- SELECT public.is_customer();
-- SELECT public.is_pm();

-- Count users by role
-- SELECT role, COUNT(*) as count FROM public.profiles GROUP BY role;

-- Find inactive users
-- SELECT email, role, updated_at FROM public.profiles WHERE is_active = false;

-- Find unverified emails
-- SELECT email, role, created_at FROM public.profiles WHERE email_verified = false;

-- =====================================================
-- END OF COMPLETE SETUP
-- =====================================================