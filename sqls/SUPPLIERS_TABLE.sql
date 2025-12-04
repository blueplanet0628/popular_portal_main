-- =====================================================
-- SUPPLIERS TABLE
-- =====================================================
-- This table stores supplier information synced with Notion
-- Matches Notion "Suppliers" database structure
-- =====================================================

CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Notion sync fields
  notion_id TEXT UNIQUE,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  
  -- Main fields (from Notion)
  supplier_name TEXT NOT NULL,                 -- Supplier Name (Title)
  change_id TEXT,                              -- Change ID (Text)
  contact_person TEXT,                         -- Contact Person (Text)
  email TEXT,                                  -- Email (Text)
  phone TEXT,                                  -- Phone (Text)
  pwd TEXT,                                    -- Pwd (Text)
  url TEXT,                                    -- URL (URL)
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_suppliers_notion_id ON public.suppliers(notion_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_supplier_name ON public.suppliers(supplier_name);
CREATE INDEX IF NOT EXISTS idx_suppliers_email ON public.suppliers(email);
CREATE INDEX IF NOT EXISTS idx_suppliers_updated_at ON public.suppliers(updated_at);

-- Add comments for documentation
COMMENT ON TABLE public.suppliers IS 'Suppliers master data synced with Notion';
COMMENT ON COLUMN public.suppliers.id IS 'Unique identifier for the supplier';
COMMENT ON COLUMN public.suppliers.notion_id IS 'Notion page ID for synchronization';
COMMENT ON COLUMN public.suppliers.notion_last_edited IS 'Last edited time in Notion (for sync tracking)';
COMMENT ON COLUMN public.suppliers.supplier_name IS 'Supplier name (Title field in Notion)';
COMMENT ON COLUMN public.suppliers.change_id IS 'Change ID';
COMMENT ON COLUMN public.suppliers.contact_person IS 'Contact person name';
COMMENT ON COLUMN public.suppliers.email IS 'Email address';
COMMENT ON COLUMN public.suppliers.phone IS 'Phone number';
COMMENT ON COLUMN public.suppliers.pwd IS 'Password or access code';
COMMENT ON COLUMN public.suppliers.url IS 'Supplier website URL';
COMMENT ON COLUMN public.suppliers.created_at IS 'Record creation timestamp';
COMMENT ON COLUMN public.suppliers.updated_at IS 'Record last update timestamp';

-- Enable Row Level Security
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "PM and Admin can insert suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "PM and Admin can update suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "Admin can delete suppliers" ON public.suppliers;

-- RLS Policies
-- All authenticated users can view suppliers
CREATE POLICY "Authenticated users can view suppliers"
  ON public.suppliers
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- PM and Admin can insert suppliers
CREATE POLICY "PM and Admin can insert suppliers"
  ON public.suppliers
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- PM and Admin can update suppliers
CREATE POLICY "PM and Admin can update suppliers"
  ON public.suppliers
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- Only Admin can delete suppliers
CREATE POLICY "Admin can delete suppliers"
  ON public.suppliers
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_suppliers_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_suppliers_updated ON public.suppliers;
CREATE TRIGGER on_suppliers_updated
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_suppliers_updated_at();