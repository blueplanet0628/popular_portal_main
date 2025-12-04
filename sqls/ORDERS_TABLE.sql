-- =====================================================
-- ORDERS TABLE
-- =====================================================
-- This table stores customer orders
-- Shipping address is retrieved from profiles table
-- =====================================================

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Order identification
  order_code TEXT UNIQUE,
  
  -- Customer and product references
  customer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  
  -- Order details
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  delivery_date DATE,
  special_notes TEXT,
  missing_components TEXT[],
  
  -- Order status
  status TEXT NOT NULL DEFAULT 'incoming' CHECK (
    status IN ('incoming', 'pending', 'in_production', 'qc', 'ready_for_packing', 'completed', 'shipped', 'cancelled')
  ),
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_orders_order_code ON public.orders(order_code);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_product_id ON public.orders(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_delivery_date ON public.orders(delivery_date);

-- Add comments for documentation
COMMENT ON TABLE public.orders IS 'Customer orders for products';
COMMENT ON COLUMN public.orders.id IS 'Unique identifier for the order';
COMMENT ON COLUMN public.orders.order_code IS 'Unique order code (e.g., ORD-2025-001)';
COMMENT ON COLUMN public.orders.customer_id IS 'Reference to the customer who placed the order';
COMMENT ON COLUMN public.orders.product_id IS 'Reference to the ordered product';
COMMENT ON COLUMN public.orders.quantity IS 'Quantity of products ordered';
COMMENT ON COLUMN public.orders.delivery_date IS 'Preferred delivery date';
COMMENT ON COLUMN public.orders.special_notes IS 'Special instructions or notes';
COMMENT ON COLUMN public.orders.missing_components IS 'Array of missing components causing production delays';
COMMENT ON COLUMN public.orders.status IS 'Current status of the order';
COMMENT ON COLUMN public.orders.created_at IS 'Order creation timestamp';
COMMENT ON COLUMN public.orders.updated_at IS 'Order last update timestamp';

-- Enable Row Level Security
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Customers can view their own orders" ON public.orders;
DROP POLICY IF EXISTS "Customers can create their own orders" ON public.orders;
DROP POLICY IF EXISTS "Customers can update their own draft orders" ON public.orders;
DROP POLICY IF EXISTS "Customers can delete their own draft orders" ON public.orders;
DROP POLICY IF EXISTS "PM can view all orders" ON public.orders;
DROP POLICY IF EXISTS "PM can update orders" ON public.orders;
DROP POLICY IF EXISTS "Admin can view all orders" ON public.orders;
DROP POLICY IF EXISTS "Admin can manage all orders" ON public.orders;

-- RLS Policies for Customers
-- Customers can view their own orders
CREATE POLICY "Customers can view their own orders"
  ON public.orders
  FOR SELECT
  USING (
    customer_id = auth.uid()
  );

-- Customers can create their own orders
CREATE POLICY "Customers can create their own orders"
  ON public.orders
  FOR INSERT
  WITH CHECK (
    customer_id = auth.uid()
  );

-- Customers can update their own incoming orders
CREATE POLICY "Customers can update their own incoming orders"
  ON public.orders
  FOR UPDATE
  USING (
    customer_id = auth.uid() AND status = 'incoming'
  )
  WITH CHECK (
    customer_id = auth.uid() AND status IN ('incoming', 'pending')
  );

-- Customers can delete their own incoming orders
CREATE POLICY "Customers can delete their own incoming orders"
  ON public.orders
  FOR DELETE
  USING (
    customer_id = auth.uid() AND status = 'incoming'
  );

-- RLS Policies for Production Managers
-- PM can view all orders
CREATE POLICY "PM can view all orders"
  ON public.orders
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'pm'
    )
  );

-- PM can update orders (except delete)
CREATE POLICY "PM can update orders"
  ON public.orders
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'pm'
    )
  );

-- RLS Policies for Admins
-- Admin can view all orders
CREATE POLICY "Admin can view all orders"
  ON public.orders
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admin can manage all orders (insert, update, delete)
CREATE POLICY "Admin can manage all orders"
  ON public.orders
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Function to generate order code
CREATE OR REPLACE FUNCTION public.generate_order_code()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  current_year TEXT;
  order_count INTEGER;
  new_code TEXT;
BEGIN
  -- Get current year
  current_year := TO_CHAR(NOW(), 'YYYY');
  
  -- Count orders created this year
  SELECT COUNT(*) INTO order_count
  FROM public.orders
  WHERE EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM NOW());
  
  -- Generate new code (increment by 1)
  new_code := 'ORD-' || current_year || '-' || LPAD((order_count + 1)::TEXT, 3, '0');
  
  RETURN new_code;
END;
$$;

-- Trigger to auto-generate order_code on insert
CREATE OR REPLACE FUNCTION public.set_order_code()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Only set order_code if it's not already set
  IF NEW.order_code IS NULL THEN
    NEW.order_code := public.generate_order_code();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_order_insert_set_code ON public.orders;
CREATE TRIGGER on_order_insert_set_code
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_order_code();

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_orders_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_orders_updated ON public.orders;
CREATE TRIGGER on_orders_updated
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_orders_updated_at();

-- Create a view to get orders with customer shipping address and product details
CREATE OR REPLACE VIEW public.orders_with_shipping AS
SELECT 
  o.*,
  p.shipping_address,
  p.company_name,
  p.contact_name,
  p.phone,
  p.email,
  prod.product_name,
  prod.category as product_category
FROM public.orders o
LEFT JOIN public.profiles p ON o.customer_id = p.id
LEFT JOIN public.products prod ON o.product_id = prod.id;

COMMENT ON VIEW public.orders_with_shipping IS 'Orders with customer shipping address, contact information, and product details';

-- Grant access to the view
GRANT SELECT ON public.orders_with_shipping TO authenticated;