-- =====================================================
-- FIX: Ensure orders_with_shipping view includes company_name from profiles
-- =====================================================
-- This ensures the view returns the company_name field from profiles table
-- so OrderDetailsDialog can display it properly

-- Drop and recreate the view with correct column references
CREATE OR REPLACE VIEW public.orders_with_shipping AS
SELECT 
  o.id,
  o.order_code,
  o.customer_id,
  o.product_id,
  o.quantity,
  o.delivery_date,
  o.special_notes,
  o.missing_components,
  o.status,
  o.created_at,
  o.updated_at,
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

-- Update comment
COMMENT ON VIEW public.orders_with_shipping IS 'Orders with customer shipping address, company name, contact information, and product details';

-- Grant access to the view
GRANT SELECT ON public.orders_with_shipping TO authenticated;
