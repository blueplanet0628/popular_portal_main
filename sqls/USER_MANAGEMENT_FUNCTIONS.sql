-- =====================================================
-- USER MANAGEMENT ADDITIONAL FUNCTIONS
-- =====================================================
-- Additional helper functions for user management
-- Run this after COMPLETE_SETUP.sql if needed
-- =====================================================

-- Function: Get all users with extended information (admin only)
CREATE OR REPLACE FUNCTION public.get_all_users_extended()
RETURNS TABLE (
  id UUID,
  email TEXT,
  role TEXT,
  contact_name TEXT,
  phone TEXT,
  shipping_address TEXT,
  avatar_url TEXT,
  notion_id TEXT,
  is_active BOOLEAN,
  email_verified BOOLEAN,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE,
  last_sign_in_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can view all users';
  END IF;

  RETURN QUERY
  SELECT 
    p.id,
    p.email,
    p.role,
    p.contact_name,
    p.phone,
    p.shipping_address,
    p.avatar_url,
    p.notion_id,
    p.is_active,
    p.email_verified,
    p.created_at,
    p.updated_at,
    au.last_sign_in_at
  FROM public.profiles p
  LEFT JOIN auth.users au ON p.id = au.id
  ORDER BY p.created_at DESC;
END;
$$;

-- Function: Update user profile (admin can update any, users can update their own)
CREATE OR REPLACE FUNCTION public.update_user_profile(
  user_id UUID,
  new_contact_name TEXT DEFAULT NULL,
  new_phone TEXT DEFAULT NULL,
  new_shipping_address TEXT DEFAULT NULL,
  new_avatar_url TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check permissions
  IF NOT public.is_admin() AND auth.uid() != user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  UPDATE public.profiles
  SET 
    contact_name = COALESCE(new_contact_name, contact_name),
    phone = COALESCE(new_phone, phone),
    shipping_address = COALESCE(new_shipping_address, shipping_address),
    avatar_url = COALESCE(new_avatar_url, avatar_url)
  WHERE id = user_id;

  RETURN FOUND;
END;
$$;

-- Function: Get user statistics (admin only)
CREATE OR REPLACE FUNCTION public.get_user_statistics()
RETURNS TABLE (
  total_users BIGINT,
  active_users BIGINT,
  inactive_users BIGINT,
  customers BIGINT,
  production_managers BIGINT,
  admins BIGINT,
  verified_emails BIGINT,
  unverified_emails BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can view user statistics';
  END IF;

  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT as total_users,
    COUNT(*) FILTER (WHERE is_active = true)::BIGINT as active_users,
    COUNT(*) FILTER (WHERE is_active = false)::BIGINT as inactive_users,
    COUNT(*) FILTER (WHERE role = 'customer')::BIGINT as customers,
    COUNT(*) FILTER (WHERE role = 'pm')::BIGINT as production_managers,
    COUNT(*) FILTER (WHERE role = 'admin')::BIGINT as admins,
    COUNT(*) FILTER (WHERE email_verified = true)::BIGINT as verified_emails,
    COUNT(*) FILTER (WHERE email_verified = false)::BIGINT as unverified_emails
  FROM public.profiles;
END;
$$;

-- Function: Search users (admin only)
CREATE OR REPLACE FUNCTION public.search_users(search_query TEXT)
RETURNS TABLE (
  id UUID,
  email TEXT,
  role TEXT,
  company_name TEXT,
  contact_name TEXT,
  phone TEXT,
  is_active BOOLEAN,
  email_verified BOOLEAN,
  created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can search users';
  END IF;

  RETURN QUERY
  SELECT 
    p.id,
    p.email,
    p.role,
    p.company_name,
    p.contact_name,
    p.phone,
    p.is_active,
    p.email_verified,
    p.created_at
  FROM public.profiles p
  WHERE 
    p.email ILIKE '%' || search_query || '%' OR
    p.contact_name ILIKE '%' || search_query || '%' OR
    p.company_name ILIKE '%' || search_query || '%' OR
    p.phone ILIKE '%' || search_query || '%'
  ORDER BY p.created_at DESC;
END;
$$;

-- Function: Get users by role with filters (admin only)
CREATE OR REPLACE FUNCTION public.get_users_by_role_filtered(
  filter_role TEXT DEFAULT NULL,
  filter_active BOOLEAN DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  email TEXT,
  role TEXT,
  company_name TEXT,
  contact_name TEXT,
  phone TEXT,
  is_active BOOLEAN,
  email_verified BOOLEAN,
  created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can filter users';
  END IF;

  RETURN QUERY
  SELECT 
    p.id,
    p.email,
    p.role,
    p.company_name,
    p.contact_name,
    p.phone,
    p.is_active,
    p.email_verified,
    p.created_at
  FROM public.profiles p
  WHERE 
    (filter_role IS NULL OR p.role = filter_role) AND
    (filter_active IS NULL OR p.is_active = filter_active)
  ORDER BY p.created_at DESC;
END;
$$;

-- Function: Bulk update user status (admin only)
CREATE OR REPLACE FUNCTION public.bulk_update_user_status(
  user_ids UUID[],
  new_status BOOLEAN
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can bulk update users';
  END IF;

  -- Prevent deactivating own account
  IF NOT new_status AND auth.uid() = ANY(user_ids) THEN
    RAISE EXCEPTION 'You cannot deactivate your own account';
  END IF;

  UPDATE public.profiles
  SET is_active = new_status
  WHERE id = ANY(user_ids);

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.get_all_users_extended() TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_user_profile(UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_statistics() TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_users(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_users_by_role_filtered(TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bulk_update_user_status(UUID[], BOOLEAN) TO authenticated;

-- Add comments
COMMENT ON FUNCTION public.get_all_users_extended() IS 'Get all users with extended information including last sign in and notion_id (admin only)';
COMMENT ON FUNCTION public.update_user_profile(UUID, TEXT, TEXT, TEXT, TEXT) IS 'Update user profile information (admin or self)';
COMMENT ON FUNCTION public.get_user_statistics() IS 'Get comprehensive user statistics (admin only)';
COMMENT ON FUNCTION public.search_users(TEXT) IS 'Search users by email, name, company, or phone (admin only)';
COMMENT ON FUNCTION public.get_users_by_role_filtered(TEXT, BOOLEAN) IS 'Get users filtered by role and active status (admin only)';
COMMENT ON FUNCTION public.bulk_update_user_status(UUID[], BOOLEAN) IS 'Bulk update user active status (admin only)';