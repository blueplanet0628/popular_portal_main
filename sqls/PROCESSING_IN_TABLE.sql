-- =====================================================
-- PROCESSING IN TABLE SETUP
-- =====================================================

CREATE TABLE IF NOT EXISTS public.processing_in (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  notion_id TEXT UNIQUE,
  date DATE,
  boxes INTEGER,
  client TEXT,
  exp_certificate TEXT,
  ingredients TEXT,
  lot_number TEXT,
  packaging TEXT,
  qty_per_box INTEGER,
  supplier TEXT,
  total DECIMAL(10, 2),
  weight TEXT,
  notion_last_edited TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_processing_in_notion_id ON public.processing_in(notion_id);
CREATE INDEX IF NOT EXISTS idx_processing_in_date ON public.processing_in(date);
CREATE INDEX IF NOT EXISTS idx_processing_in_client ON public.processing_in(client);
CREATE INDEX IF NOT EXISTS idx_processing_in_supplier ON public.processing_in(supplier);
CREATE INDEX IF NOT EXISTS idx_processing_in_lot_number ON public.processing_in(lot_number);

COMMENT ON TABLE public.processing_in IS 'Processing in records synced from Notion';
COMMENT ON COLUMN public.processing_in.notion_id IS 'Notion page ID for bidirectional sync';
COMMENT ON COLUMN public.processing_in.date IS 'Processing date';
COMMENT ON COLUMN public.processing_in.boxes IS 'Number of boxes';
COMMENT ON COLUMN public.processing_in.client IS 'Client reference';
COMMENT ON COLUMN public.processing_in.exp_certificate IS 'Expiration certificate information';
COMMENT ON COLUMN public.processing_in.ingredients IS 'Ingredients references';
COMMENT ON COLUMN public.processing_in.lot_number IS 'Lot number';
COMMENT ON COLUMN public.processing_in.packaging IS 'Packaging references';
COMMENT ON COLUMN public.processing_in.qty_per_box IS 'Quantity per box';
COMMENT ON COLUMN public.processing_in.supplier IS 'Supplier reference';
COMMENT ON COLUMN public.processing_in.total IS 'Total calculated value';
COMMENT ON COLUMN public.processing_in.weight IS 'Weight information';
COMMENT ON COLUMN public.processing_in.notion_last_edited IS 'Last edit time in Notion for sync tracking';

ALTER TABLE public.processing_in ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "PMs can view all processing in records" ON public.processing_in;
DROP POLICY IF EXISTS "PMs can manage processing in records" ON public.processing_in;
DROP POLICY IF EXISTS "Admins can view all processing in records" ON public.processing_in;
DROP POLICY IF EXISTS "Admins can manage processing in records" ON public.processing_in;

CREATE POLICY "PMs can view all processing in records"
  ON public.processing_in
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

CREATE POLICY "PMs can manage processing in records"
  ON public.processing_in
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('pm', 'admin')
    )
  );

CREATE POLICY "Admins can view all processing in records"
  ON public.processing_in
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can manage processing in records"
  ON public.processing_in
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

DROP TRIGGER IF EXISTS on_processing_in_updated ON public.processing_in;
CREATE TRIGGER on_processing_in_updated
  BEFORE UPDATE ON public.processing_in
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

DO $$
DECLARE
  record_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO record_count FROM public.processing_in;
  
  RAISE NOTICE '';
  RAISE NOTICE '=================================';
  RAISE NOTICE 'PROCESSING IN TABLE SETUP COMPLETE';
  RAISE NOTICE '=================================';
  RAISE NOTICE '';
  RAISE NOTICE '✅ Processing in table created';
  RAISE NOTICE '✅ RLS policies applied';
  RAISE NOTICE '✅ Triggers configured';
  RAISE NOTICE '✅ Current records: %', record_count;
  RAISE NOTICE '';
END $$;