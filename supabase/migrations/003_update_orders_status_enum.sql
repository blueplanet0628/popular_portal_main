-- Migration: Update orders table status constraint and policies
-- Description: Updates order statuses from draft/pending/approved to incoming/pending/in_production/qc/ready_for_packing/completed/shipped/cancelled
-- Date: 2025-11-21

BEGIN;

-- Drop existing check constraint
ALTER TABLE public.orders
DROP CONSTRAINT IF EXISTS orders_status_check;

-- Add new check constraint with updated status values
ALTER TABLE public.orders
ADD CONSTRAINT orders_status_check CHECK (
  status IN ('incoming', 'pending', 'in_production', 'qc', 'ready_for_packing', 'completed', 'shipped', 'cancelled')
);

-- Update default status from 'pending' to 'incoming'
ALTER TABLE public.orders
ALTER COLUMN status SET DEFAULT 'incoming';

-- Drop old RLS policies
DROP POLICY IF EXISTS "Customers can update their own draft orders" ON public.orders;
DROP POLICY IF EXISTS "Customers can delete their own draft orders" ON public.orders;

-- Create new RLS policies for incoming orders
CREATE POLICY "Customers can update their own incoming orders"
  ON public.orders
  FOR UPDATE
  USING (customer_id = auth.uid() AND status = 'incoming')
  WITH CHECK (customer_id = auth.uid() AND status IN ('incoming', 'pending'));

CREATE POLICY "Customers can delete their own incoming orders"
  ON public.orders
  FOR DELETE
  USING (customer_id = auth.uid() AND status = 'incoming');

COMMIT;
