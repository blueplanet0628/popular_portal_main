-- Migration: Add COA column to orders table
-- Description: Adds a COA (Certificate of Analysis) column to store file URLs for QC to Ready for Packing transitions
-- Date: 2025-11-21

BEGIN;

-- Add COA column to orders table
ALTER TABLE public.orders
ADD COLUMN coa_url TEXT;

-- Add comment to the column
COMMENT ON COLUMN public.orders.coa_url IS 'URL to the Certificate of Analysis file stored in Supabase Storage';

COMMIT;