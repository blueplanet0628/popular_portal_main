-- =====================================================
-- MIGRATION SCRIPT: Add Shipping Address & Admin Restriction
-- =====================================================
-- Run this if you already executed COMPLETE_SETUP.sql before
-- This adds the new features without recreating everything
-- =====================================================

-- =====================================================
-- STEP 1: Add shipping_address column
-- =====================================================

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS shipping_address TEXT;

COMMENT ON COLUMN public.profiles.shipping_address IS 'Shipping address (required for customers)';

-- =====================================================
-- STEP 2: Update trigger function (with admin restriction)
-- =====================================================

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

-- =====================================================
-- STEP 3: Update helper function (with admin restriction)
-- =====================================================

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

-- =====================================================
-- STEP 4: Update views (include shipping_address)
-- =====================================================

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
-- STEP 5: Verification
-- =====================================================

DO $$
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE '=================================';
  RAISE NOTICE 'MIGRATION COMPLETE';
  RAISE NOTICE '=================================';
  RAISE NOTICE '';
  RAISE NOTICE '✅ Added shipping_address column';
  RAISE NOTICE '✅ Updated handle_new_user() trigger';
  RAISE NOTICE '✅ Updated get_user_profile() function';
  RAISE NOTICE '✅ Updated update_user_role() function';
  RAISE NOTICE '✅ Updated users_overview view';
  RAISE NOTICE '✅ Updated active_customers view';
  RAISE NOTICE '✅ Updated my_profile view';
  RAISE NOTICE '';
  RAISE NOTICE 'NEW FEATURES:';
  RAISE NOTICE '1. Shipping address field (required for customers)';
  RAISE NOTICE '2. Only 1 admin allowed in the system';
  RAISE NOTICE '';
  RAISE NOTICE 'NEXT STEPS:';
  RAISE NOTICE '1. Update frontend code (Signup.tsx)';
  RAISE NOTICE '2. Test customer signup with shipping address';
  RAISE NOTICE '3. Test admin restriction';
  RAISE NOTICE '';
END $$;

-- =====================================================
-- OPTIONAL: Update existing customers
-- =====================================================

-- Uncomment if you want to set a default address for existing customers
-- UPDATE public.profiles 
-- SET shipping_address = 'Address not provided'
-- WHERE role = 'customer' AND shipping_address IS NULL;

-- =====================================================
-- TEST QUERIES
-- =====================================================

-- Check if shipping_address column exists
-- SELECT column_name, data_type 
-- FROM information_schema.columns 
-- WHERE table_name = 'profiles' AND column_name = 'shipping_address';

-- Check admin count (should be 0 or 1)
-- SELECT COUNT(*) as admin_count FROM public.profiles WHERE role = 'admin';

-- View all customer addresses
-- SELECT email, company_name, shipping_address 
-- FROM public.profiles WHERE role = 'customer';