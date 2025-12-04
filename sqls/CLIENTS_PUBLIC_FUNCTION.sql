-- =====================================================
-- PUBLIC CLIENTS FETCH FUNCTION
-- =====================================================
-- This function allows anonymous users (during signup) to fetch available brands
-- It uses SECURITY DEFINER to bypass RLS policies
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_available_clients()
RETURNS TABLE (
  id UUID,
  notion_id TEXT,
  brand_name TEXT,
  contact_name TEXT,
  email TEXT,
  phone TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT clients.id, clients.notion_id, clients.brand_name, clients.contact_name, clients.email, clients.phone
  FROM public.clients
  ORDER BY clients.brand_name ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to anonymous/public role
GRANT EXECUTE ON FUNCTION public.get_available_clients() TO anon;
GRANT EXECUTE ON FUNCTION public.get_available_clients() TO authenticated;