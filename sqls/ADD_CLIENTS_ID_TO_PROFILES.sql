-- =====================================================
-- ADD CLIENTS_ID TO PROFILES TABLE
-- =====================================================
-- This migration adds a foreign key reference to the clients table
-- in the profiles table to link customer accounts with their brands
-- =====================================================

-- Add clients_id column to profiles table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS clients_id UUID REFERENCES public.clients(id) ON DELETE SET NULL;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_profiles_clients_id ON public.profiles(clients_id);

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.clients_id IS 'Reference to the client/brand (from clients table) - only used for customer accounts';

-- Update RLS policy to allow customers to update their own clients_id during profile update
-- This is already covered by existing "Users can update their own profile" policy