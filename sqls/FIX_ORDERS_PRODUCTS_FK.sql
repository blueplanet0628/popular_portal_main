-- =====================================================
-- FIX ORDERS-PRODUCTS FOREIGN KEY RELATIONSHIP
-- =====================================================
-- This script ensures the foreign key relationship between
-- orders and products is properly configured for Supabase joins
-- =====================================================

-- First, check if there are any orders with invalid product_id references
-- (This will help identify data integrity issues)
SELECT 
    o.id as order_id,
    o.product_id,
    'Invalid product reference' as issue
FROM public.orders o
LEFT JOIN public.products p ON o.product_id = p.id
WHERE p.id IS NULL;

-- If the above query returns any rows, you'll need to fix those orders first
-- before recreating the foreign key constraint

-- Drop the existing foreign key constraint if it exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'orders_product_id_fkey' 
        AND table_name = 'orders'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.orders DROP CONSTRAINT orders_product_id_fkey;
        RAISE NOTICE 'Dropped existing foreign key constraint';
    END IF;
END $$;

-- Recreate the foreign key constraint with the correct name
-- This ensures Supabase's PostgREST can properly resolve the relationship
ALTER TABLE public.orders
ADD CONSTRAINT orders_product_id_fkey
FOREIGN KEY (product_id)
REFERENCES public.products(id)
ON DELETE RESTRICT;

-- Verify the constraint was created successfully
SELECT 
    tc.constraint_name, 
    tc.table_name, 
    kcu.column_name, 
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    rc.update_rule,
    rc.delete_rule
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
  AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
  AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints AS rc
  ON tc.constraint_name = rc.constraint_name
  AND tc.table_schema = rc.constraint_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
  AND tc.table_schema = 'public'
  AND tc.table_name = 'orders'
  AND kcu.column_name = 'product_id';

-- Test the relationship with a sample query
-- This should return orders with their associated products
SELECT 
    o.id,
    o.order_code,
    o.quantity,
    o.status,
    p.id as product_id,
    p.product_name
FROM public.orders o
LEFT JOIN public.products p ON o.product_id = p.id
LIMIT 5;

COMMENT ON CONSTRAINT orders_product_id_fkey ON public.orders IS 
'Foreign key relationship to products table, used by Supabase PostgREST for joins';