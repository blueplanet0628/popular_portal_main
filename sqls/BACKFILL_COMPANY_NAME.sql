-- =====================================================
-- MIGRATION: Backfill Company Name for Existing Users
-- =====================================================
-- This migration populates company_name for existing users based on their notion_id
-- Maps users to brands from the clients table
-- Run this file in the Supabase SQL Editor AFTER running ADD_COMPANY_NAME_FIELD.sql
-- =====================================================

-- Step 1: Backfill company_name for existing customer users
-- This joins profiles with clients table to populate company_name based on notion_id
UPDATE public.profiles p
SET company_name = c.brand_name
FROM public.clients c
WHERE p.notion_id::TEXT = c.notion_id::TEXT
  AND p.company_name IS NULL
  AND p.role = 'customer';

-- Step 2: Verify the update
-- Run this query to check how many records were updated:
-- SELECT COUNT(*) as updated_count FROM public.profiles WHERE company_name IS NOT NULL;

-- Step 3: Check which users still have NULL company_name after the backfill
-- SELECT id, email, company_name, contact_name, notion_id FROM public.profiles 
-- WHERE company_name IS NULL AND role = 'customer'
-- ORDER BY created_at DESC;

-- Confirmation message
-- Backfill completed!
-- - Existing users with notion_id matching a client brand now have company_name populated
-- - New users signing up will automatically get company_name from the signup form
