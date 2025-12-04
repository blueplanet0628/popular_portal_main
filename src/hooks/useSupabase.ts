import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

/**
 * Custom hook to access Supabase client and auth state
 * Use this hook when you need to interact with Supabase database or storage
 */
export function useSupabase() {
  const { user, session } = useAuth();

  return {
    supabase,
    user,
    session,
    isAuthenticated: !!user,
  };
}