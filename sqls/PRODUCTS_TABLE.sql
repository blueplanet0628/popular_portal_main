-- =====================================================
-- PRODUCTS TABLE
-- =====================================================
-- This table stores product and formula information synced with Notion
-- Matches Notion "Product & Formulas" database structure
-- =====================================================

CREATE TABLE IF NOT EXISTS public.products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Notion sync fields
  notion_id TEXT UNIQUE,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  
  -- Main fields (from Notion)
  product_name TEXT NOT NULL,                  -- Product Name (Title)
  category TEXT,                               -- Category (Select)
  clients TEXT,                                -- Clients (Relation - stored as text)
  fda_ndc TEXT,                                -- FDA--NDC (Text/Number)
  formula_url TEXT,                            -- Formula (Files - stored as URL)
  mmr_url TEXT,                                -- MMR (Files - stored as URL)
  organic BOOLEAN DEFAULT false,              -- ORGANIC (Checkbox)
  status TEXT,                                 -- Status (Status/Select)
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_products_notion_id ON public.products(notion_id);
CREATE INDEX IF NOT EXISTS idx_products_product_name ON public.products(product_name);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_products_clients ON public.products(clients);
CREATE INDEX IF NOT EXISTS idx_products_organic ON public.products(organic);
CREATE INDEX IF NOT EXISTS idx_products_updated_at ON public.products(updated_at);

-- Add comments for documentation
COMMENT ON TABLE public.products IS 'Products and formulas master data synced with Notion';
COMMENT ON COLUMN public.products.id IS 'Unique identifier for the product';
COMMENT ON COLUMN public.products.notion_id IS 'Notion page ID for synchronization';
COMMENT ON COLUMN public.products.notion_last_edited IS 'Last edited time in Notion (for sync tracking)';
COMMENT ON COLUMN public.products.product_name IS 'Product name (Title field in Notion)';
COMMENT ON COLUMN public.products.category IS 'Product category';
COMMENT ON COLUMN public.products.clients IS 'Associated clients (relation stored as text)';
COMMENT ON COLUMN public.products.fda_ndc IS 'FDA National Drug Code';
COMMENT ON COLUMN public.products.formula_url IS 'Formula file URL';
COMMENT ON COLUMN public.products.mmr_url IS 'MMR (Master Manufacturing Record) file URL';
COMMENT ON COLUMN public.products.organic IS 'Organic certification status';
COMMENT ON COLUMN public.products.status IS 'Product status';
COMMENT ON COLUMN public.products.created_at IS 'Record creation timestamp';
COMMENT ON COLUMN public.products.updated_at IS 'Record last update timestamp';

-- Enable Row Level Security
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view products" ON public.products;
DROP POLICY IF EXISTS "PM and Admin can insert products" ON public.products;
DROP POLICY IF EXISTS "PM and Admin can update products" ON public.products;
DROP POLICY IF EXISTS "Admin can delete products" ON public.products;

-- RLS Policies
-- All authenticated users can view products
CREATE POLICY "Authenticated users can view products"
  ON public.products
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- PM and Admin can insert products
CREATE POLICY "PM and Admin can insert products"
  ON public.products
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- PM and Admin can update products
CREATE POLICY "PM and Admin can update products"
  ON public.products
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- Only Admin can delete products
CREATE POLICY "Admin can delete products"
  ON public.products
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_products_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_products_updated ON public.products;
CREATE TRIGGER on_products_updated
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_products_updated_at();