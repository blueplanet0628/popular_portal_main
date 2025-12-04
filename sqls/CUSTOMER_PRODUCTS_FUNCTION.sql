-- =====================================================
-- CUSTOMER PRODUCTS FUNCTION
-- =====================================================
-- This function returns products available for a specific customer
-- based on matching the customer's notion_id with products' clients field
-- Run this file in the Supabase SQL Editor
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_customer_products()
RETURNS TABLE (
  id UUID,
  notion_id TEXT,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  product_name TEXT,
  category TEXT,
  clients TEXT,
  fda_ndc TEXT,
  formula_url TEXT,
  mmr_url TEXT,
  organic BOOLEAN,
  status TEXT,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE
) AS $$
DECLARE
  customer_notion_id TEXT;
BEGIN
  -- Get the current user's notion_id from profiles table
  SELECT p.notion_id INTO customer_notion_id
  FROM public.profiles p
  WHERE p.id = auth.uid()
  LIMIT 1;
  
  -- If customer has no notion_id, return empty result
  IF customer_notion_id IS NULL THEN
    RETURN;
  END IF;
  
  -- Return products where the customer's notion_id is in the clients field
  -- The clients field may contain comma-separated notion_ids
  RETURN QUERY
  SELECT 
    pr.id,
    pr.notion_id,
    pr.notion_last_edited,
    pr.product_name,
    pr.category,
    pr.clients,
    pr.fda_ndc,
    pr.formula_url,
    pr.mmr_url,
    pr.organic,
    pr.status,
    pr.created_at,
    pr.updated_at
  FROM public.products pr
  WHERE pr.clients ILIKE '%' || customer_notion_id || '%'
  ORDER BY pr.product_name ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users only
GRANT EXECUTE ON FUNCTION public.get_customer_products() TO authenticated;

-- Add comment
COMMENT ON FUNCTION public.get_customer_products() IS 'Get products available for the current authenticated customer based on their notion_id';