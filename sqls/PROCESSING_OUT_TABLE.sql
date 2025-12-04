-- =====================================================
-- PROCESSING OUT TABLE SETUP
-- =====================================================

CREATE TABLE IF NOT EXISTS public.processing_out (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  notion_id TEXT UNIQUE,
  date DATE,
  cases INTEGER,
  exp TEXT,
  invoice_number TEXT,
  order_id TEXT,
  product TEXT,
  qty INTEGER,
  untitled_database TEXT,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_processing_out_notion_id ON public.processing_out(notion_id);
CREATE INDEX IF NOT EXISTS idx_processing_out_date ON public.processing_out(date);
CREATE INDEX IF NOT EXISTS idx_processing_out_order_id ON public.processing_out(order_id);
CREATE INDEX IF NOT EXISTS idx_processing_out_invoice_number ON public.processing_out(invoice_number);
CREATE INDEX IF NOT EXISTS idx_processing_out_product ON public.processing_out(product);

COMMENT ON TABLE public.processing_out IS 'Processing out records synced from Notion';
COMMENT ON COLUMN public.processing_out.notion_id IS 'Notion page ID for bidirectional sync';
COMMENT ON COLUMN public.processing_out.date IS 'Processing date';
COMMENT ON COLUMN public.processing_out.cases IS 'Number of cases';
COMMENT ON COLUMN public.processing_out.exp IS 'Expiration information';
COMMENT ON COLUMN public.processing_out.invoice_number IS 'Invoice number';
COMMENT ON COLUMN public.processing_out.order_id IS 'Order ID reference';
COMMENT ON COLUMN public.processing_out.product IS 'Product reference';
COMMENT ON COLUMN public.processing_out.qty IS 'Quantity';
COMMENT ON COLUMN public.processing_out.untitled_database IS 'Additional database reference';
COMMENT ON COLUMN public.processing_out.notion_last_edited IS 'Last edit time in Notion for sync tracking';

ALTER TABLE public.processing_out ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "PMs can view all processing out records" ON public.processing_out;
DROP POLICY IF EXISTS "PMs can manage processing out records" ON public.processing_out;
DROP POLICY IF EXISTS "Admins can view all processing out records" ON public.processing_out;
DROP POLICY IF EXISTS "Admins can manage processing out records" ON public.processing_out;

CREATE POLICY "PMs can view all processing out records"
  ON public.processing_out
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

CREATE POLICY "PMs can manage processing out records"
  ON public.processing_out
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

CREATE POLICY "Admins can view all processing out records"
  ON public.processing_out
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can manage processing out records"
  ON public.processing_out
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

DROP TRIGGER IF EXISTS on_processing_out_updated ON public.processing_out;
CREATE TRIGGER on_processing_out_updated
  BEFORE UPDATE ON public.processing_out
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

DO $$
DECLARE
  record_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO record_count FROM public.processing_out;
  
  RAISE NOTICE '';
  RAISE NOTICE '=================================';
  RAISE NOTICE 'PROCESSING OUT TABLE SETUP COMPLETE';
  RAISE NOTICE '=================================';
  RAISE NOTICE '';
  RAISE NOTICE '✅ Processing out table created';
  RAISE NOTICE '✅ RLS policies applied';
  RAISE NOTICE '✅ Triggers configured';
  RAISE NOTICE '✅ Current records: %', record_count;
  RAISE NOTICE '';
END $$;