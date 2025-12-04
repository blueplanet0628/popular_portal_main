-- =====================================================
-- FIX ORDERS_WITH_SHIPPING VIEW
-- =====================================================
-- This fixes the orders_with_shipping view to use correct column names
-- from the products table
-- =====================================================

-- Drop and recreate the view with correct column references
CREATE OR REPLACE VIEW public.orders_with_shipping AS
SELECT 
  o.*,
  p.shipping_address,
  p.company_name,
  p.contact_name,
  p.phone,
  p.email,
  prod.product_name,
  prod.category as product_category
FROM public.orders o
LEFT JOIN public.profiles p ON o.customer_id = p.id
LEFT JOIN public.products prod ON o.product_id = prod.id;

COMMENT ON VIEW public.orders_with_shipping IS 'Orders with customer shipping address, contact information, and product details';

-- Grant access to the view
GRANT SELECT ON public.orders_with_shipping TO authenticated;