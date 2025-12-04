-- =====================================================
-- INGREDIENTS TABLE
-- =====================================================
-- This table stores ingredient information synced with Notion
-- Matches Notion "Ingredients Master Log" database structure
-- =====================================================

CREATE TABLE IF NOT EXISTS public.ingredients (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Notion sync fields
  notion_id TEXT UNIQUE,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  
  -- Main fields (from Notion)
  ingredient TEXT NOT NULL,                    -- INGREDIENT (Title)
  customer TEXT,                               -- CUSTOMER (Person - stored as text)
  inci TEXT,                                   -- INCI (Text)
  lot_number TEXT,                             -- LOT# (Text)
  quantity_available_oz DECIMAL(10, 2),       -- Quantity Available oz (Number)
  remaining_stock DECIMAL(10, 2),             -- Remaining Stock (Formula - read-only)
  status TEXT,                                 -- STATUS (Select)
  stock_used DECIMAL(10, 2),                  -- Stock Used (Rollup - read-only)
  exp_certificate TEXT,                        -- EXP CERTIFICATE (Files - stored as URL/text)
  suppliers TEXT,                              -- Suppliers (Relation - stored as text)
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_ingredients_notion_id ON public.ingredients(notion_id);
CREATE INDEX IF NOT EXISTS idx_ingredients_ingredient ON public.ingredients(ingredient);
CREATE INDEX IF NOT EXISTS idx_ingredients_status ON public.ingredients(status);
CREATE INDEX IF NOT EXISTS idx_ingredients_customer ON public.ingredients(customer);
CREATE INDEX IF NOT EXISTS idx_ingredients_lot_number ON public.ingredients(lot_number);
CREATE INDEX IF NOT EXISTS idx_ingredients_updated_at ON public.ingredients(updated_at);

-- Add comments for documentation
COMMENT ON TABLE public.ingredients IS 'Ingredients master data synced with Notion';
COMMENT ON COLUMN public.ingredients.id IS 'Unique identifier for the ingredient';
COMMENT ON COLUMN public.ingredients.notion_id IS 'Notion page ID for synchronization';
COMMENT ON COLUMN public.ingredients.notion_last_edited IS 'Last edited time in Notion (for sync tracking)';
COMMENT ON COLUMN public.ingredients.ingredient IS 'Ingredient name (Title field in Notion)';
COMMENT ON COLUMN public.ingredients.customer IS 'Customer associated with ingredient';
COMMENT ON COLUMN public.ingredients.inci IS 'INCI (International Nomenclature of Cosmetic Ingredients) name';
COMMENT ON COLUMN public.ingredients.lot_number IS 'Lot number';
COMMENT ON COLUMN public.ingredients.quantity_available_oz IS 'Quantity available in ounces';
COMMENT ON COLUMN public.ingredients.remaining_stock IS 'Remaining stock (calculated field from Notion)';
COMMENT ON COLUMN public.ingredients.status IS 'Status of the ingredient';
COMMENT ON COLUMN public.ingredients.stock_used IS 'Stock used (rollup from Notion)';
COMMENT ON COLUMN public.ingredients.exp_certificate IS 'Expiration certificate file reference';
COMMENT ON COLUMN public.ingredients.suppliers IS 'Suppliers (relation stored as text)';
COMMENT ON COLUMN public.ingredients.created_at IS 'Record creation timestamp';
COMMENT ON COLUMN public.ingredients.updated_at IS 'Record last update timestamp';

-- Enable Row Level Security
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view ingredients" ON public.ingredients;
DROP POLICY IF EXISTS "PM and Admin can insert ingredients" ON public.ingredients;
DROP POLICY IF EXISTS "PM and Admin can update ingredients" ON public.ingredients;
DROP POLICY IF EXISTS "Admin can delete ingredients" ON public.ingredients;

-- RLS Policies
-- All authenticated users can view ingredients
CREATE POLICY "Authenticated users can view ingredients"
  ON public.ingredients
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- PM and Admin can insert ingredients
CREATE POLICY "PM and Admin can insert ingredients"
  ON public.ingredients
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- PM and Admin can update ingredients
CREATE POLICY "PM and Admin can update ingredients"
  ON public.ingredients
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- Only Admin can delete ingredients
CREATE POLICY "Admin can delete ingredients"
  ON public.ingredients
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_ingredients_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_ingredients_updated ON public.ingredients;
CREATE TRIGGER on_ingredients_updated
  BEFORE UPDATE ON public.ingredients
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_ingredients_updated_at();