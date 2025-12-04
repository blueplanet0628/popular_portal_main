-- =====================================================
-- ORDER INVENTORY REQUIREMENTS TABLE
-- =====================================================
-- This table stores the required inventory items for each order
-- Links orders to ingredients and packaging with required quantities
-- =====================================================

CREATE TABLE IF NOT EXISTS public.order_inventory_requirements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Order reference
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  
  -- Inventory type and reference
  inventory_type TEXT NOT NULL CHECK (inventory_type IN ('ingredient', 'packaging')),
  inventory_id UUID NOT NULL,
  inventory_name TEXT NOT NULL,
  
  -- Required quantity
  required_quantity NUMERIC NOT NULL CHECK (required_quantity > 0),
  unit TEXT,
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Ensure unique combination of order and inventory item
  UNIQUE(order_id, inventory_type, inventory_id)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_order_inventory_order_id ON public.order_inventory_requirements(order_id);
CREATE INDEX IF NOT EXISTS idx_order_inventory_type ON public.order_inventory_requirements(inventory_type);
CREATE INDEX IF NOT EXISTS idx_order_inventory_inventory_id ON public.order_inventory_requirements(inventory_id);

-- Add comments for documentation
COMMENT ON TABLE public.order_inventory_requirements IS 'Required inventory items (ingredients and packaging) for each order';
COMMENT ON COLUMN public.order_inventory_requirements.id IS 'Unique identifier';
COMMENT ON COLUMN public.order_inventory_requirements.order_id IS 'Reference to the order';
COMMENT ON COLUMN public.order_inventory_requirements.inventory_type IS 'Type of inventory: ingredient or packaging';
COMMENT ON COLUMN public.order_inventory_requirements.inventory_id IS 'Reference to the inventory item (ingredient or packaging)';
COMMENT ON COLUMN public.order_inventory_requirements.inventory_name IS 'Name of the inventory item (cached for display)';
COMMENT ON COLUMN public.order_inventory_requirements.required_quantity IS 'Required quantity for this order';
COMMENT ON COLUMN public.order_inventory_requirements.unit IS 'Unit of measurement (oz, boxes, etc.)';

-- Enable Row Level Security
ALTER TABLE public.order_inventory_requirements ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Customers can view their order requirements" ON public.order_inventory_requirements;
DROP POLICY IF EXISTS "PM can view all order requirements" ON public.order_inventory_requirements;
DROP POLICY IF EXISTS "PM can manage order requirements" ON public.order_inventory_requirements;
DROP POLICY IF EXISTS "Admin can view all order requirements" ON public.order_inventory_requirements;
DROP POLICY IF EXISTS "Admin can manage all order requirements" ON public.order_inventory_requirements;

-- RLS Policies for Customers
-- Customers can view requirements for their own orders
CREATE POLICY "Customers can view their order requirements"
  ON public.order_inventory_requirements
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_inventory_requirements.order_id
      AND orders.customer_id = auth.uid()
    )
  );

-- RLS Policies for Production Managers
-- PM can view all order requirements
CREATE POLICY "PM can view all order requirements"
  ON public.order_inventory_requirements
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'pm'
    )
  );

-- PM can manage order requirements
CREATE POLICY "PM can manage order requirements"
  ON public.order_inventory_requirements
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'pm'
    )
  );

-- RLS Policies for Admins
-- Admin can view all order requirements
CREATE POLICY "Admin can view all order requirements"
  ON public.order_inventory_requirements
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admin can manage all order requirements
CREATE POLICY "Admin can manage all order requirements"
  ON public.order_inventory_requirements
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_order_inventory_requirements_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_order_inventory_requirements_updated ON public.order_inventory_requirements;
CREATE TRIGGER on_order_inventory_requirements_updated
  BEFORE UPDATE ON public.order_inventory_requirements
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_order_inventory_requirements_updated_at();

-- Grant access
GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_inventory_requirements TO authenticated;