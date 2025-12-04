-- =====================================================
-- MIGRATION: Remove Company Name Field
-- =====================================================
-- This migration removes the company_name column from the profiles table
-- and updates the trigger function to no longer store company_name data.
-- Run this file in the Supabase SQL Editor.
-- =====================================================

-- Step 1: Drop the company_name column from profiles table
ALTER TABLE public.profiles DROP COLUMN IF EXISTS company_name;

-- Step 2: Update the handle_new_user trigger function to remove company_name insertion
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
    clients_id,
    email_verified
  )
  VALUES (
    NEW.id,
    NEW.email,
    user_role,
    NEW.raw_user_meta_data->>'contactName',
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'shippingAddress',
    (NEW.raw_user_meta_data->>'clientsId')::UUID,
    NEW.email_confirmed_at IS NOT NULL
  );
  RETURN NEW;
END;
$$;

-- Confirmation message
-- Migration completed successfully!
-- - Dropped company_name column from profiles table
-- - Updated handle_new_user() trigger function