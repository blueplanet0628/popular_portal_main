-- =====================================================
-- USER TABLE SETUP BASED ON SIGNUP INTERFACE
-- =====================================================
-- This script creates the public.profiles table that stores
-- extended user information collected during signup.
-- Run this file in the Supabase SQL Editor.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'pm', 'admin')),
  contact_name TEXT,
  phone TEXT,
  shipping_address TEXT,
  avatar_url TEXT,
  notion_id TEXT,
  is_active BOOLEAN DEFAULT true,
  email_verified BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);
CREATE INDEX IF NOT EXISTS idx_profiles_notion_id ON public.profiles(notion_id);

COMMENT ON TABLE public.profiles IS 'Extended user profile information linked to auth.users';
COMMENT ON COLUMN public.profiles.role IS 'User role selected at signup: customer, pm, or admin';
COMMENT ON COLUMN public.profiles.contact_name IS 'Primary contact name provided during signup';
COMMENT ON COLUMN public.profiles.phone IS 'Contact phone number provided during signup';
COMMENT ON COLUMN public.profiles.shipping_address IS 'Shipping address (required for customer role)';
COMMENT ON COLUMN public.profiles.notion_id IS 'Notion ID from selected brand (client) at signup';
COMMENT ON COLUMN public.profiles.is_active IS 'Indicates whether the user account is active';
COMMENT ON COLUMN public.profiles.email_verified IS 'Reflects whether the email has been verified';

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can delete profiles" ON public.profiles;

-- Helper function to get user role from JWT claims (avoids infinite recursion)
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN COALESCE(
    current_setting('request.jwt.claims', true)::json->>'user_role',
    (SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1)
  );
END;
$$;

-- Allow all users (including customers) to view their own profile
CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

-- Allow all users (including customers) to update their own profile
-- Users can update: contact_name, company_name, phone, shipping_address
-- Users cannot update: id, email, role, is_active, email_verified (protected by trigger/application logic)
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Allow profile creation during signup (used by trigger)
CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Allow admins to view all profiles (using SECURITY DEFINER function to avoid recursion)
CREATE POLICY "Admins can view all profiles"
  ON public.profiles
  FOR SELECT
  USING (public.get_user_role() = 'admin');

-- Allow admins to update any profile (including role changes and activation status)
CREATE POLICY "Admins can update all profiles"
  ON public.profiles
  FOR UPDATE
  USING (public.get_user_role() = 'admin');

-- Allow admins to delete profiles
CREATE POLICY "Admins can delete profiles"
  ON public.profiles
  FOR DELETE
  USING (public.get_user_role() = 'admin');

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
  user_role := COALESCE(NEW.raw_user_meta_data->>'role', 'customer');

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
    contact_name,
    phone,
    shipping_address,
    notion_id,
    email_verified
  )
  VALUES (
    NEW.id,
    NEW.email,
    user_role,
    NEW.raw_user_meta_data->>'contactName',
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'shippingAddress',
    NEW.raw_user_meta_data->>'notionId',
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

CREATE OR REPLACE FUNCTION public.set_user_role_claim()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE auth.users
  SET raw_app_meta_data = 
    COALESCE(raw_app_meta_data, '{}'::jsonb) || 
    jsonb_build_object('user_role', NEW.role)
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_role_set ON public.profiles;
CREATE TRIGGER on_profile_role_set
  AFTER INSERT OR UPDATE OF role ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_user_role_claim();