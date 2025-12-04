-- =====================================================
-- LABEL GRAPHICS TABLE
-- =====================================================
-- This table stores label graphics information synced with Notion
-- Matches Notion "Label Graphics" database structure
-- =====================================================

CREATE TABLE IF NOT EXISTS public.label_graphics (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Notion sync fields
  notion_id TEXT UNIQUE,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  
  -- Main fields (from Notion)
  name TEXT NOT NULL,                          -- Name (Title)
  client TEXT,                                 -- Client (Relation/Text)
  graphics TEXT,                               -- Graphics (URL/File)
  product_formulas TEXT,                       -- Product & Formulas (Relation/Text)
  
  -- Additional fields (managed in Supabase)
  notes TEXT,                                  -- Additional notes
  is_active BOOLEAN DEFAULT true,              -- Active status
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_label_graphics_notion_id ON public.label_graphics(notion_id);
CREATE INDEX IF NOT EXISTS idx_label_graphics_name ON public.label_graphics(name);
CREATE INDEX IF NOT EXISTS idx_label_graphics_client ON public.label_graphics(client);
CREATE INDEX IF NOT EXISTS idx_label_graphics_is_active ON public.label_graphics(is_active);
CREATE INDEX IF NOT EXISTS idx_label_graphics_updated_at ON public.label_graphics(updated_at);

-- Add comments for documentation
COMMENT ON TABLE public.label_graphics IS 'Label graphics catalog synced with Notion Label Graphics database';
COMMENT ON COLUMN public.label_graphics.id IS 'Unique identifier for the label graphic';
COMMENT ON COLUMN public.label_graphics.notion_id IS 'Notion page ID for synchronization';
COMMENT ON COLUMN public.label_graphics.notion_last_edited IS 'Last edited time in Notion (for sync tracking)';
COMMENT ON COLUMN public.label_graphics.name IS 'Label graphic name (Title field in Notion)';
COMMENT ON COLUMN public.label_graphics.client IS 'Client associated with label graphic (Relation field in Notion)';
COMMENT ON COLUMN public.label_graphics.graphics IS 'Graphics file URL or reference (URL/File field in Notion)';
COMMENT ON COLUMN public.label_graphics.product_formulas IS 'Product & Formulas associated (Relation field in Notion)';
COMMENT ON COLUMN public.label_graphics.notes IS 'Additional notes (managed in Supabase only)';
COMMENT ON COLUMN public.label_graphics.is_active IS 'Whether the label graphic is active';
COMMENT ON COLUMN public.label_graphics.created_at IS 'Record creation timestamp';
COMMENT ON COLUMN public.label_graphics.updated_at IS 'Record last update timestamp';

-- Enable Row Level Security
ALTER TABLE public.label_graphics ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view label graphics" ON public.label_graphics;
DROP POLICY IF EXISTS "PM and Admin can insert label graphics" ON public.label_graphics;
DROP POLICY IF EXISTS "PM and Admin can update label graphics" ON public.label_graphics;
DROP POLICY IF EXISTS "Admin can delete label graphics" ON public.label_graphics;

-- RLS Policies
-- All authenticated users can view label graphics
CREATE POLICY "Authenticated users can view label graphics"
  ON public.label_graphics
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- PM and Admin can insert label graphics
CREATE POLICY "PM and Admin can insert label graphics"
  ON public.label_graphics
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- PM and Admin can update label graphics
CREATE POLICY "PM and Admin can update label graphics"
  ON public.label_graphics
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- Only Admin can delete label graphics
CREATE POLICY "Admin can delete label graphics"
  ON public.label_graphics
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_label_graphics_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_label_graphics_updated ON public.label_graphics;
CREATE TRIGGER on_label_graphics_updated
  BEFORE UPDATE ON public.label_graphics
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_label_graphics_updated_at();