-- =====================================================
-- ADD BATCH NUMBER FIELD TO ORDERS TABLE
-- =====================================================
-- This migration adds:
-- 1. batch_number: Text field to store batch number entered during QC transition
-- =====================================================

-- Add batch_number column
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS batch_number TEXT;

-- Add comment
COMMENT ON COLUMN public.orders.batch_number IS 'Batch number entered when order transitions from In Production to QC status';

-- Update the orders_with_shipping view to include batch_number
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