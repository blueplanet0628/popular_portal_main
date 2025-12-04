-- Create quickbooks_credentials table for storing OAuth tokens and realm ID
CREATE TABLE public.quickbooks_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  access_token text NOT NULL,
  refresh_token text NOT NULL,
  realm_id text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create index for faster user lookups
CREATE INDEX idx_quickbooks_credentials_user_id ON public.quickbooks_credentials(user_id);

-- Enable Row Level Security
ALTER TABLE public.quickbooks_credentials ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own QB credentials
CREATE POLICY "Users can view their own QB credentials"
  ON public.quickbooks_credentials
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own QB credentials
CREATE POLICY "Users can insert their own QB credentials"
  ON public.quickbooks_credentials
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own QB credentials
CREATE POLICY "Users can update their own QB credentials"
  ON public.quickbooks_credentials
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own QB credentials
CREATE POLICY "Users can delete their own QB credentials"
  ON public.quickbooks_credentials
  FOR DELETE
  USING (auth.uid() = user_id);

-- Grant access to authenticated users
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quickbooks_credentials TO authenticated;
