/**
 * Supabase Helper Functions
 * 
 * Common utility functions for working with Supabase
 */

import { supabase } from './supabase';
import { UserRole } from '@/contexts/RoleContext';

/**
 * Get the current user's role from metadata
 */
export const getCurrentUserRole = async (): Promise<UserRole | null> => {
  const { data: { user } } = await supabase.auth.getUser();
  return user?.user_metadata?.role as UserRole || null;
};

/**
 * Update user metadata (including role)
 */
export const updateUserMetadata = async (metadata: Record<string, any>) => {
  const { data, error } = await supabase.auth.updateUser({
    data: metadata,
  });
  return { data, error };
};

/**
 * Check if user is authenticated
 */
export const isAuthenticated = async (): Promise<boolean> => {
  const { data: { session } } = await supabase.auth.getSession();
  return !!session;
};

/**
 * Get current session
 */
export const getCurrentSession = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
};

/**
 * Get current user
 */
export const getCurrentUser = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
};

/**
 * Sign in with email and password
 */
export const signInWithEmail = async (email: string, password: string) => {
  return await supabase.auth.signInWithPassword({ email, password });
};

/**
 * Sign up with email and password
 */
export const signUpWithEmail = async (
  email: string,
  password: string,
  metadata?: Record<string, any>
) => {
  return await supabase.auth.signUp({
    email,
    password,
    options: {
      data: metadata,
    },
  });
};

/**
 * Sign out
 */
export const signOut = async () => {
  return await supabase.auth.signOut();
};

/**
 * Send password reset email
 */
export const sendPasswordResetEmail = async (email: string) => {
  return await supabase.auth.resetPasswordForEmail(email);
};

/**
 * Update password
 */
export const updatePassword = async (newPassword: string) => {
  return await supabase.auth.updateUser({ password: newPassword });
};

/**
 * Example: Fetch data with user filter
 * Replace 'your_table' with your actual table name
 */
export const fetchUserData = async (tableName: string) => {
  const user = await getCurrentUser();
  if (!user) return { data: null, error: new Error('Not authenticated') };

  return await supabase
    .from(tableName)
    .select('*')
    .eq('user_id', user.id);
};

/**
 * Example: Insert data with user association
 */
export const insertUserData = async (tableName: string, data: Record<string, any>) => {
  const user = await getCurrentUser();
  if (!user) return { data: null, error: new Error('Not authenticated') };

  return await supabase
    .from(tableName)
    .insert({ ...data, user_id: user.id });
};

/**
 * Subscribe to auth state changes
 */
export const onAuthStateChange = (callback: (event: string, session: any) => void) => {
  return supabase.auth.onAuthStateChange(callback);
};

/**
 * Get user profile with extended information
 */
export const getUserProfile = async (userId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // No rows returned
      return null;
    }
    throw new Error(error.message);
  }

  return data;
};