-- =====================================================
-- INGREDIENT COSTS TABLE
-- =====================================================
-- This table stores ingredient cost information synced with Notion
-- Matches Notion "Ingredient Cost" database structure
-- =====================================================

CREATE TABLE IF NOT EXISTS public.ingredient_costs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Notion sync fields
  notion_id TEXT UNIQUE,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  
  -- Main fields (from Notion)
  ingredient TEXT NOT NULL,                    -- Ingredient (Title)
  price_per_oz DECIMAL(10, 2),                -- price_per_oz (Number)
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_ingredient_costs_notion_id ON public.ingredient_costs(notion_id);
CREATE INDEX IF NOT EXISTS idx_ingredient_costs_ingredient ON public.ingredient_costs(ingredient);
CREATE INDEX IF NOT EXISTS idx_ingredient_costs_updated_at ON public.ingredient_costs(updated_at);

-- Add comments for documentation
COMMENT ON TABLE public.ingredient_costs IS 'Ingredient cost data synced with Notion';
COMMENT ON COLUMN public.ingredient_costs.id IS 'Unique identifier for the ingredient cost record';
COMMENT ON COLUMN public.ingredient_costs.notion_id IS 'Notion page ID for synchronization';
COMMENT ON COLUMN public.ingredient_costs.notion_last_edited IS 'Last edited time in Notion (for sync tracking)';
COMMENT ON COLUMN public.ingredient_costs.ingredient IS 'Ingredient name (Title field in Notion)';
COMMENT ON COLUMN public.ingredient_costs.price_per_oz IS 'Price per ounce';
COMMENT ON COLUMN public.ingredient_costs.created_at IS 'Record creation timestamp';
COMMENT ON COLUMN public.ingredient_costs.updated_at IS 'Record last update timestamp';

-- Enable Row Level Security
ALTER TABLE public.ingredient_costs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view ingredient costs" ON public.ingredient_costs;
DROP POLICY IF EXISTS "PM and Admin can insert ingredient costs" ON public.ingredient_costs;
DROP POLICY IF EXISTS "PM and Admin can update ingredient costs" ON public.ingredient_costs;
DROP POLICY IF EXISTS "Admin can delete ingredient costs" ON public.ingredient_costs;

-- RLS Policies
-- All authenticated users can view ingredient costs
CREATE POLICY "Authenticated users can view ingredient costs"
  ON public.ingredient_costs
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- PM and Admin can insert ingredient costs
CREATE POLICY "PM and Admin can insert ingredient costs"
  ON public.ingredient_costs
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- PM and Admin can update ingredient costs
CREATE POLICY "PM and Admin can update ingredient costs"
  ON public.ingredient_costs
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

-- Only Admin can delete ingredient costs
CREATE POLICY "Admin can delete ingredient costs"
  ON public.ingredient_costs
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_ingredient_costs_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_ingredient_costs_updated ON public.ingredient_costs;
CREATE TRIGGER on_ingredient_costs_updated
  BEFORE UPDATE ON public.ingredient_costs
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_ingredient_costs_updated_at();