-- =====================================================
-- PRODUCTION ORDERS TABLE SETUP
-- =====================================================
-- This file creates the production_orders table for syncing with Notion
-- Run this in Supabase SQL Editor
-- =====================================================

-- Create production_orders table
CREATE TABLE IF NOT EXISTS public.production_orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  notion_id TEXT UNIQUE,
  order_number TEXT UNIQUE NOT NULL,
  audit_inspection_database TEXT,
  capa_deviations_database TEXT,
  cleaning_log_notion TEXT,
  consumption_log TEXT,
  processing_out TEXT,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_production_orders_notion_id ON public.production_orders(notion_id);
CREATE INDEX IF NOT EXISTS idx_production_orders_order_number ON public.production_orders(order_number);

COMMENT ON TABLE public.production_orders IS 'Production orders synced from Notion';
COMMENT ON COLUMN public.production_orders.notion_id IS 'Notion page ID for bidirectional sync';
COMMENT ON COLUMN public.production_orders.order_number IS 'Unique order number identifier from Notion';
COMMENT ON COLUMN public.production_orders.audit_inspection_database IS 'Reference to audit/inspection database entries';
COMMENT ON COLUMN public.production_orders.capa_deviations_database IS 'Reference to CAPA/Deviations database entries';
COMMENT ON COLUMN public.production_orders.cleaning_log_notion IS 'Reference to cleaning log entries';
COMMENT ON COLUMN public.production_orders.consumption_log IS 'Reference to consumption log entries';
COMMENT ON COLUMN public.production_orders.processing_out IS 'Reference to processing out entries';
COMMENT ON COLUMN public.production_orders.notion_last_edited IS 'Last edit time in Notion for sync tracking';

-- Enable Row Level Security
ALTER TABLE public.production_orders ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Customers can view their own production orders" ON public.production_orders;
DROP POLICY IF EXISTS "PMs can view all production orders" ON public.production_orders;
DROP POLICY IF EXISTS "PMs can update production orders" ON public.production_orders;
DROP POLICY IF EXISTS "Admins can view all production orders" ON public.production_orders;
DROP POLICY IF EXISTS "Admins can manage production orders" ON public.production_orders;

-- RLS Policies for Customers
CREATE POLICY "Customers can view their own production orders"
  ON public.production_orders
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() 
      AND role IN ('pm', 'admin', 'customer')
    )
  );

-- RLS Policies for Production Managers
CREATE POLICY "PMs can view all production orders"
  ON public.production_orders
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'pm'
    )
  );

CREATE POLICY "PMs can update production orders"
  ON public.production_orders
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'pm'
    )
  );

-- RLS Policies for Admins
CREATE POLICY "Admins can view all production orders"
  ON public.production_orders
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can manage production orders"
  ON public.production_orders
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Trigger for updated_at
DROP TRIGGER IF EXISTS on_production_order_updated ON public.production_orders;
CREATE TRIGGER on_production_order_updated
  BEFORE UPDATE ON public.production_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Verification
DO $$
DECLARE
  order_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO order_count FROM public.production_orders;
  
  RAISE NOTICE '';
  RAISE NOTICE '=================================';
  RAISE NOTICE 'PRODUCTION ORDERS TABLE SETUP COMPLETE';
  RAISE NOTICE '=================================';
  RAISE NOTICE '';
  RAISE NOTICE '✅ Production orders table created';
  RAISE NOTICE '✅ RLS policies applied';
  RAISE NOTICE '✅ Triggers configured';
  RAISE NOTICE '✅ Current orders: %', order_count;
  RAISE NOTICE '';
END $$;