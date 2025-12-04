-- =====================================================
-- COMPLETE SOP INTEGRATION SETUP
-- =====================================================
-- This script sets up the complete SOP integration
-- including table, indexes, RLS policies, and triggers
-- =====================================================

-- Drop existing table if needed (CAUTION: This will delete all data)
-- Uncomment the line below only if you want to recreate the table
-- DROP TABLE IF EXISTS public.sops CASCADE;

-- =====================================================
-- CREATE SOPS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.sops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notion_id TEXT UNIQUE NOT NULL,
  
  -- Core fields from Notion
  sop TEXT NOT NULL,
  approved_by_maria BOOLEAN DEFAULT false,
  brand TEXT,
  batch_id TEXT,
  change_id TEXT,
  event_id TEXT,
  mmr_sop_url TEXT,
  product TEXT,
  training_id TEXT,
  warehouse_log TEXT,
  
  -- Metadata
  notion_last_edited TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- =====================================================
-- CREATE INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_sops_notion_id ON public.sops(notion_id);
CREATE INDEX IF NOT EXISTS idx_sops_product ON public.sops(product);
CREATE INDEX IF NOT EXISTS idx_sops_brand ON public.sops(brand);
CREATE INDEX IF NOT EXISTS idx_sops_approved ON public.sops(approved_by_maria);
CREATE INDEX IF NOT EXISTS idx_sops_updated_at ON public.sops(updated_at);
CREATE INDEX IF NOT EXISTS idx_sops_batch_id ON public.sops(batch_id);

-- =====================================================
-- ENABLE ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.sops ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- DROP EXISTING POLICIES
-- =====================================================

DROP POLICY IF EXISTS "Allow authenticated users to read sops" ON public.sops;
DROP POLICY IF EXISTS "Allow authenticated users to insert sops" ON public.sops;
DROP POLICY IF EXISTS "Allow authenticated users to update sops" ON public.sops;
DROP POLICY IF EXISTS "Allow service role full access to sops" ON public.sops;

-- =====================================================
-- CREATE RLS POLICIES
-- =====================================================

-- Allow authenticated users to read all SOPs
CREATE POLICY "Allow authenticated users to read sops"
  ON public.sops
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow authenticated users to insert SOPs (for sync)
CREATE POLICY "Allow authenticated users to insert sops"
  ON public.sops
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update SOPs (for sync)
CREATE POLICY "Allow authenticated users to update sops"
  ON public.sops
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow service role full access (for Notion sync function)
CREATE POLICY "Allow service role full access to sops"
  ON public.sops
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- =====================================================
-- CREATE TRIGGER FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION update_sops_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- CREATE TRIGGER
-- =====================================================

DROP TRIGGER IF EXISTS update_sops_updated_at_trigger ON public.sops;

CREATE TRIGGER update_sops_updated_at_trigger
  BEFORE UPDATE ON public.sops
  FOR EACH ROW
  EXECUTE FUNCTION update_sops_updated_at();

-- =====================================================
-- GRANT PERMISSIONS
-- =====================================================

GRANT ALL ON public.sops TO authenticated;
GRANT ALL ON public.sops TO service_role;
GRANT ALL ON public.sops TO postgres;

-- =====================================================
-- CREATE HELPER FUNCTIONS
-- =====================================================

-- Function to get SOP statistics
CREATE OR REPLACE FUNCTION get_sop_stats()
RETURNS TABLE (
  total_sops BIGINT,
  approved_sops BIGINT,
  pending_sops BIGINT,
  sops_with_documents BIGINT,
  unique_products BIGINT,
  unique_brands BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*)::BIGINT as total_sops,
    COUNT(*) FILTER (WHERE approved_by_maria = true)::BIGINT as approved_sops,
    COUNT(*) FILTER (WHERE approved_by_maria = false)::BIGINT as pending_sops,
    COUNT(*) FILTER (WHERE mmr_sop_url IS NOT NULL)::BIGINT as sops_with_documents,
    COUNT(DISTINCT product)::BIGINT as unique_products,
    COUNT(DISTINCT brand)::BIGINT as unique_brands
  FROM public.sops;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to search SOPs
CREATE OR REPLACE FUNCTION search_sops(search_term TEXT)
RETURNS SETOF public.sops AS $$
BEGIN
  RETURN QUERY
  SELECT *
  FROM public.sops
  WHERE
    sop ILIKE '%' || search_term || '%' OR
    product ILIKE '%' || search_term || '%' OR
    brand ILIKE '%' || search_term || '%' OR
    batch_id ILIKE '%' || search_term || '%' OR
    change_id ILIKE '%' || search_term || '%' OR
    event_id ILIKE '%' || search_term || '%' OR
    training_id ILIKE '%' || search_term || '%'
  ORDER BY updated_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get SOPs by product
CREATE OR REPLACE FUNCTION get_sops_by_product(product_name TEXT)
RETURNS SETOF public.sops AS $$
BEGIN
  RETURN QUERY
  SELECT *
  FROM public.sops
  WHERE product = product_name
  ORDER BY updated_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get approved SOPs only
CREATE OR REPLACE FUNCTION get_approved_sops()
RETURNS SETOF public.sops AS $$
BEGIN
  RETURN QUERY
  SELECT *
  FROM public.sops
  WHERE approved_by_maria = true
  ORDER BY updated_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- VERIFICATION QUERIES
-- =====================================================

-- Check if table exists
SELECT EXISTS (
  SELECT FROM information_schema.tables 
  WHERE table_schema = 'public' 
  AND table_name = 'sops'
) as table_exists;

-- Check indexes
SELECT
  indexname,
  indexdef
FROM pg_indexes
WHERE tablename = 'sops'
AND schemaname = 'public';

-- Check RLS policies
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'sops';

-- Check triggers
SELECT
  trigger_name,
  event_manipulation,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE event_object_table = 'sops';

-- Get SOP statistics
SELECT * FROM get_sop_stats();

-- =====================================================
-- SAMPLE DATA (OPTIONAL)
-- =====================================================
-- Uncomment to insert sample data for testing

/*
INSERT INTO public.sops (
  notion_id,
  sop,
  approved_by_maria,
  brand,
  batch_id,
  product,
  mmr_sop_url
) VALUES
  (
    'sample-notion-id-1',
    'Lavender Face Serum Production SOP',
    true,
    'PurOlea',
    'MBR-2024-001',
    'Lavender Face Serum',
    'https://docs.google.com/document/d/sample1'
  ),
  (
    'sample-notion-id-2',
    'Rose Water Toner Manufacturing Process',
    true,
    'PurOlea',
    'MBR-2024-002',
    'Rose Water Toner',
    'https://docs.google.com/document/d/sample2'
  ),
  (
    'sample-notion-id-3',
    'Vitamin C Cream Formulation',
    false,
    'PurOlea',
    'MBR-2024-003',
    'Vitamin C Cream',
    NULL
  );
*/

-- =====================================================
-- CLEANUP COMMANDS (USE WITH CAUTION)
-- =====================================================

-- To drop all helper functions:
-- DROP FUNCTION IF EXISTS get_sop_stats();
-- DROP FUNCTION IF EXISTS search_sops(TEXT);
-- DROP FUNCTION IF EXISTS get_sops_by_product(TEXT);
-- DROP FUNCTION IF EXISTS get_approved_sops();

-- To drop the table and all related objects:
-- DROP TABLE IF EXISTS public.sops CASCADE;

-- =====================================================
-- NEXT STEPS
-- =====================================================
-- 1. Set environment variable in Supabase:
--    NOTION_SOPS_DB_ID=26dcb3d934c6818cb423dbd678c71988
--
-- 2. Grant Notion integration access to the database
--
-- 3. Deploy the updated notion-sync edge function:
--    supabase functions deploy notion-sync
--
-- 4. Test the sync:
--    curl -X POST https://YOUR_PROJECT_ID.supabase.co/functions/v1/notion-sync
--
-- 5. Verify data:
--    SELECT * FROM public.sops;
-- =====================================================