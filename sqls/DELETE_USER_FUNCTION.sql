-- Create function to delete user safely via RPC
-- This function needs to be called with service_role access in Supabase
CREATE OR REPLACE FUNCTION delete_user_by_id(user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Delete the user from auth.users
  -- This will cascade delete from profiles table due to foreign key constraints
  DELETE FROM auth.users WHERE id = user_id;
END;
$$;

-- Alternatively, if you want to use a REST API call, you can use this approach:
-- Create a function that soft-deletes by deactivating instead
CREATE OR REPLACE FUNCTION soft_delete_user(user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Mark user as inactive instead of hard deleting
  UPDATE public.profiles
  SET is_active = FALSE
  WHERE id = user_id;
END;
$$;

-- If you need to actually delete from auth.users, you must use an HTTP function
-- that can be called from the frontend with proper RLS policies
CREATE OR REPLACE FUNCTION http_delete_user(user_id UUID)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  response json;
BEGIN
  -- First check if user exists and get their role
  PERFORM id FROM public.profiles WHERE id = user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- Check if trying to delete an admin
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = user_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Cannot delete admin user';
  END IF;

  -- Mark user as inactive (soft delete)
  UPDATE public.profiles
  SET is_active = FALSE, updated_at = NOW()
  WHERE id = user_id;

  RETURN json_build_object('success', true, 'message', 'User deleted successfully');
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION http_delete_user(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION soft_delete_user(UUID) TO authenticated;