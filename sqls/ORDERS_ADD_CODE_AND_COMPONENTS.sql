-- =====================================================
-- ADD ORDER CODE AND MISSING COMPONENTS FIELDS
-- =====================================================
-- This migration adds:
-- 1. order_code: Auto-generated unique code (ORD-2025-001)
-- 2. missing_components: Text array to track missing items
-- =====================================================

-- Add order_code column
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS order_code TEXT UNIQUE;

-- Add missing_components column (stored as TEXT array)
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS missing_components TEXT[];

-- Add comments
COMMENT ON COLUMN public.orders.order_code IS 'Unique order code (e.g., ORD-2025-001)';
COMMENT ON COLUMN public.orders.missing_components IS 'Array of missing components causing production delays';

-- Create a function to generate order code
CREATE OR REPLACE FUNCTION public.generate_order_code()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  current_year TEXT;
  order_count INTEGER;
  new_code TEXT;
BEGIN
  -- Get current year
  current_year := TO_CHAR(NOW(), 'YYYY');
  
  -- Count orders created this year
  SELECT COUNT(*) INTO order_count
  FROM public.orders
  WHERE EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM NOW());
  
  -- Generate new code (increment by 1)
  new_code := 'ORD-' || current_year || '-' || LPAD((order_count + 1)::TEXT, 3, '0');
  
  RETURN new_code;
END;
$$;

-- Create a trigger to auto-generate order_code on insert
CREATE OR REPLACE FUNCTION public.set_order_code()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Only set order_code if it's not already set
  IF NEW.order_code IS NULL THEN
    NEW.order_code := public.generate_order_code();
  END IF;
  RETURN NEW;
END;
$$;

-- Drop trigger if exists and create new one
DROP TRIGGER IF EXISTS on_order_insert_set_code ON public.orders;
CREATE TRIGGER on_order_insert_set_code
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_order_code();

-- Update existing orders to have order codes (if any exist)
DO $$
DECLARE
  order_record RECORD;
  year_text TEXT;
  counter INTEGER;
  prev_year TEXT := '';
BEGIN
  counter := 0;
  
  FOR order_record IN 
    SELECT id, created_at 
    FROM public.orders 
    WHERE order_code IS NULL 
    ORDER BY created_at ASC
  LOOP
    year_text := TO_CHAR(order_record.created_at, 'YYYY');
    
    -- Reset counter for new year
    IF year_text != prev_year THEN
      counter := 0;
      prev_year := year_text;
    END IF;
    
    counter := counter + 1;
    
    UPDATE public.orders
    SET order_code = 'ORD-' || year_text || '-' || LPAD(counter::TEXT, 3, '0')
    WHERE id = order_record.id;
  END LOOP;
END $$;

-- Create index for order_code for faster lookups
CREATE INDEX IF NOT EXISTS idx_orders_order_code ON public.orders(order_code);

-- Recreate the orders_with_shipping view to include new fields
DROP VIEW IF EXISTS public.orders_with_shipping;
CREATE OR REPLACE VIEW public.orders_with_shipping AS
SELECT 
  o.*,
  p.shipping_address,
  p.contact_name,
  p.phone,
  p.email,
  prod.product_name as product_name,
  prod.category as product_category
FROM public.orders o
LEFT JOIN public.profiles p ON o.customer_id = p.id
LEFT JOIN public.products prod ON o.product_id = prod.id;

COMMENT ON VIEW public.orders_with_shipping IS 'Orders with customer shipping address, contact information, and product details';

-- Grant access to the view
GRANT SELECT ON public.orders_with_shipping TO authenticated;