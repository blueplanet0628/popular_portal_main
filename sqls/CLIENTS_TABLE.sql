-- =====================================================
-- CLIENTS TABLE
-- =====================================================
-- This table stores client information synced with Notion
-- Matches Notion "Clients" database structure
-- =====================================================

CREATE TABLE IF NOT EXISTS public.clients (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Notion sync fields
  notion_id TEXT UNIQUE,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  
  -- Main fields (from Notion)
  brand_name TEXT NOT NULL,                    -- BRAND NAME (Title)
  contact_name TEXT,                           -- CONTACT NAME (Text)
  contract TEXT,                               -- Contract (Text)
  email TEXT,                                  -- Email (Email)
  nda TEXT,                                    -- NDA (Text)
  phone TEXT,                                  -- PHONE (Phone)
  status TEXT,                                 -- Status (Select/Status)
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_clients_notion_id ON public.clients(notion_id);
CREATE INDEX IF NOT EXISTS idx_clients_brand_name ON public.clients(brand_name);
CREATE INDEX IF NOT EXISTS idx_clients_email ON public.clients(email);
CREATE INDEX IF NOT EXISTS idx_clients_status ON public.clients(status);
CREATE INDEX IF NOT EXISTS idx_clients_updated_at ON public.clients(updated_at);

-- Add comments for documentation
COMMENT ON TABLE public.clients IS 'Clients master data synced with Notion';
COMMENT ON COLUMN public.clients.id IS 'Unique identifier for the client';
COMMENT ON COLUMN public.clients.notion_id IS 'Notion page ID for synchronization';
COMMENT ON COLUMN public.clients.notion_last_edited IS 'Last edited time in Notion (for sync tracking)';
COMMENT ON COLUMN public.clients.brand_name IS 'Brand name (Title field in Notion)';
COMMENT ON COLUMN public.clients.contact_name IS 'Contact person name';
COMMENT ON COLUMN public.clients.contract IS 'Contract information';
COMMENT ON COLUMN public.clients.email IS 'Email address';
COMMENT ON COLUMN public.clients.nda IS 'NDA information';
COMMENT ON COLUMN public.clients.phone IS 'Phone number';
COMMENT ON COLUMN public.clients.status IS 'Client status';
COMMENT ON COLUMN public.clients.created_at IS 'Record creation timestamp';
COMMENT ON COLUMN public.clients.updated_at IS 'Record last update timestamp';

-- Enable Row Level Security
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view clients" ON public.clients;
DROP POLICY IF EXISTS "PM and Admin can insert clients" ON public.clients;
DROP POLICY IF EXISTS "PM and Admin can update clients" ON public.clients;
DROP POLICY IF EXISTS "Admin can delete clients" ON public.clients;

-- RLS Policies
-- All users (authenticated and anon during signup) can view clients
CREATE POLICY "All users can view clients"
  ON public.clients
  FOR SELECT
  USING (true);

-- PM and Admin can insert clients
CREATE POLICY "PM and Admin can insert clients"
  ON public.clients
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- PM and Admin can update clients
CREATE POLICY "PM and Admin can update clients"
  ON public.clients
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- Only Admin can delete clients
CREATE POLICY "Admin can delete clients"
  ON public.clients
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_clients_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_clients_updated ON public.clients;
CREATE TRIGGER on_clients_updated
  BEFORE UPDATE ON public.clients
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_clients_updated_at();