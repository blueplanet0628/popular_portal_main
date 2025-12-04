-- Add pricing fields to orders table for QuickBooks integration
-- This migration adds columns needed for invoice creation

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS subtotal DECIMAL(10, 2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS processing_fee DECIMAL(10, 2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tax DECIMAL(10, 2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS total DECIMAL(10, 2) DEFAULT 0;

-- Add comment documentation
COMMENT ON COLUMN public.orders.subtotal IS 'Product subtotal (quantity × unit price)';
COMMENT ON COLUMN public.orders.processing_fee IS 'Processing or service fee';
COMMENT ON COLUMN public.orders.tax IS 'Sales tax amount';
COMMENT ON COLUMN public.orders.total IS 'Total invoice amount (subtotal + processing_fee + tax)';

-- Create function to calculate order totals
CREATE OR REPLACE FUNCTION public.calculate_order_total()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Calculate total from components
  NEW.total := COALESCE(NEW.subtotal, 0) + COALESCE(NEW.processing_fee, 0) + COALESCE(NEW.tax, 0);
  RETURN NEW;
END;
$$;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_orders_calculate_total ON public.orders;

-- Create trigger to auto-calculate total on insert or update
CREATE TRIGGER on_orders_calculate_total
  BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.calculate_order_total();

-- Update existing records with default values if subtotal is 0
UPDATE public.orders
SET 
  subtotal = 0,
  processing_fee = 0,
  tax = 0,
  total = 0
WHERE subtotal IS NULL OR subtotal = 0;
