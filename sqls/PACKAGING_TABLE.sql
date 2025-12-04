-- =====================================================
-- PACKAGING TABLE
-- =====================================================
-- This table stores packaging information synced with Notion
-- Matches Notion "Packaging Master Log" database structure
-- =====================================================

CREATE TABLE IF NOT EXISTS public.packaging (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Notion sync fields
  notion_id TEXT UNIQUE,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  
  -- Main fields (from Notion)
  packaging TEXT NOT NULL,                     -- PACKAGING (Title)
  boxes INTEGER,                               -- BOXES (Number)
  customer TEXT,                               -- CUSTOMER (Person - stored as text)
  description TEXT,                            -- DESCRIPTION (Text)
  lot_number TEXT,                             -- LOT# (Text)
  qty_per_box INTEGER,                         -- QTY/BOX (Number)
  received DATE,                               -- Received (Date)
  stock INTEGER,                               -- STOCK (Number)
  suppliers TEXT,                              -- Suppliers (Relation - stored as text)
  total INTEGER,                               -- TOTAL (Formula - read-only)
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_packaging_notion_id ON public.packaging(notion_id);
CREATE INDEX IF NOT EXISTS idx_packaging_packaging ON public.packaging(packaging);
CREATE INDEX IF NOT EXISTS idx_packaging_customer ON public.packaging(customer);
CREATE INDEX IF NOT EXISTS idx_packaging_lot_number ON public.packaging(lot_number);
CREATE INDEX IF NOT EXISTS idx_packaging_received ON public.packaging(received);
CREATE INDEX IF NOT EXISTS idx_packaging_updated_at ON public.packaging(updated_at);

-- Add comments for documentation
COMMENT ON TABLE public.packaging IS 'Packaging master data synced with Notion';
COMMENT ON COLUMN public.packaging.id IS 'Unique identifier for the packaging';
COMMENT ON COLUMN public.packaging.notion_id IS 'Notion page ID for synchronization';
COMMENT ON COLUMN public.packaging.notion_last_edited IS 'Last edited time in Notion (for sync tracking)';
COMMENT ON COLUMN public.packaging.packaging IS 'Packaging name (Title field in Notion)';
COMMENT ON COLUMN public.packaging.boxes IS 'Number of boxes';
COMMENT ON COLUMN public.packaging.customer IS 'Customer associated with packaging';
COMMENT ON COLUMN public.packaging.description IS 'Packaging description';
COMMENT ON COLUMN public.packaging.lot_number IS 'Lot number';
COMMENT ON COLUMN public.packaging.qty_per_box IS 'Quantity per box';
COMMENT ON COLUMN public.packaging.received IS 'Date received';
COMMENT ON COLUMN public.packaging.stock IS 'Stock quantity';
COMMENT ON COLUMN public.packaging.suppliers IS 'Suppliers (relation stored as text)';
COMMENT ON COLUMN public.packaging.total IS 'Total quantity (calculated field from Notion)';
COMMENT ON COLUMN public.packaging.created_at IS 'Record creation timestamp';
COMMENT ON COLUMN public.packaging.updated_at IS 'Record last update timestamp';

-- Enable Row Level Security
ALTER TABLE public.packaging ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view packaging" ON public.packaging;
DROP POLICY IF EXISTS "PM and Admin can insert packaging" ON public.packaging;
DROP POLICY IF EXISTS "PM and Admin can update packaging" ON public.packaging;
DROP POLICY IF EXISTS "Admin can delete packaging" ON public.packaging;

-- RLS Policies
-- All authenticated users can view packaging
CREATE POLICY "Authenticated users can view packaging"
  ON public.packaging
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- PM and Admin can insert packaging
CREATE POLICY "PM and Admin can insert packaging"
  ON public.packaging
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- PM and Admin can update packaging
CREATE POLICY "PM and Admin can update packaging"
  ON public.packaging
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- Only Admin can delete packaging
CREATE POLICY "Admin can delete packaging"
  ON public.packaging
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_packaging_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_packaging_updated ON public.packaging;
CREATE TRIGGER on_packaging_updated
  BEFORE UPDATE ON public.packaging
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_packaging_updated_at();