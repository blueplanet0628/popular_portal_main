-- =====================================================
-- MIGRATION: Add Company Name Field
-- =====================================================
-- This migration adds the company_name column to the profiles table
-- and updates the trigger function to store company_name data from signup metadata.
-- Run this file in the Supabase SQL Editor.
-- =====================================================

-- Step 1: Add company_name column to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS company_name TEXT;

-- Step 2: Drop and recreate the trigger to ensure it uses the new function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Step 3: Update the handle_new_user trigger function to include company_name insertion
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
    company_name,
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
    NEW.raw_user_meta_data->>'companyName',
    NEW.raw_user_meta_data->>'notionId',
    NEW.email_confirmed_at IS NOT NULL
  );
  RETURN NEW;
END;
$$;

-- Step 4: Recreate the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Step 5: Verify the migration by checking existing data
-- This query will show you profiles with company_name populated:
-- SELECT id, email, company_name, contact_name FROM public.profiles WHERE company_name IS NOT NULL;

-- Confirmation message
-- Migration completed successfully!
-- - Added company_name column to profiles table if it didn't exist
-- - Recreated the on_auth_user_created trigger
-- - Updated handle_new_user() trigger function to capture company_name from signup metadata (companyName key)
-- - NEW USERS will automatically have company_name populated from the signup form
