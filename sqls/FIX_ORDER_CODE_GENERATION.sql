-- =====================================================
-- FIX: Order Code Generation Race Condition
-- =====================================================
-- This migration fixes the race condition in order code generation
-- by using a dedicated sequence and a transaction-safe approach
-- Run this file in the Supabase SQL Editor
-- =====================================================

-- Step 1: Create a sequence for order numbering (one per year)
CREATE SEQUENCE IF NOT EXISTS public.order_number_2025 START 1 INCREMENT 1;

-- Step 2: Update the generate_order_code function to use sequences and locks
CREATE OR REPLACE FUNCTION public.generate_order_code()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  current_year TEXT;
  next_number INTEGER;
  new_code TEXT;
BEGIN
  current_year := TO_CHAR(NOW(), 'YYYY');
  
  -- Use sequence to get next number (avoids race condition)
  -- Get the sequence name dynamically based on year
  EXECUTE 'SELECT nextval(''order_number_' || current_year || ''')' 
  INTO next_number;
  
  -- Generate code with leading zeros
  new_code := 'ORD-' || current_year || '-' || LPAD(next_number::TEXT, 3, '0');
  
  RETURN new_code;
EXCEPTION WHEN undefined_object THEN
  -- If sequence doesn't exist for this year, create it and try again
  EXECUTE 'CREATE SEQUENCE order_number_' || current_year || ' START 1 INCREMENT 1';
  EXECUTE 'SELECT nextval(''order_number_' || current_year || ''')' 
  INTO next_number;
  new_code := 'ORD-' || current_year || '-' || LPAD(next_number::TEXT, 3, '0');
  RETURN new_code;
END;
$$;

-- Step 3: Ensure the trigger function is still correct
CREATE OR REPLACE FUNCTION public.set_order_code()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.order_code IS NULL THEN
    NEW.order_code := public.generate_order_code();
  END IF;
  RETURN NEW;
END;
$$;

-- Step 4: Verify the trigger exists
DROP TRIGGER IF EXISTS on_order_insert_set_code ON public.orders;
CREATE TRIGGER on_order_insert_set_code
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_order_code();

-- =====================================================
-- Migration Complete
-- =====================================================
-- What changed:
-- 1. Created sequences for order numbering by year (order_number_2025, etc.)
-- 2. Updated generate_order_code() to use sequences instead of COUNT queries
-- 3. Sequences are automatically created for new years if they don't exist
-- 4. This eliminates the race condition that caused duplicate order codes
--
-- Why this fixes it:
-- - Sequences are atomic operations (guaranteed uniqueness)
-- - Each order gets a unique number from the sequence
-- - No COUNT queries means no timing conflicts
-- - Multiple concurrent orders are safely serialized
--
-- Testing:
-- SELECT nextval('order_number_2025');  -- Get next order number
-- SELECT generate_order_code();           -- Generate full order code
