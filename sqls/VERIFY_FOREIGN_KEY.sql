-- =====================================================
-- VERIFY AND FIX FOREIGN KEY RELATIONSHIP
-- =====================================================
-- This ensures the foreign key relationship between orders and products
-- is properly set up for Supabase joins to work
-- =====================================================

-- Check if the foreign key constraint exists
DO $$
BEGIN
    -- Drop the constraint if it exists (to recreate it properly)
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'orders_product_id_fkey' 
        AND table_name = 'orders'
    ) THEN
        ALTER TABLE public.orders DROP CONSTRAINT orders_product_id_fkey;
    END IF;
END $$;

-- Recreate the foreign key constraint
ALTER TABLE public.orders
ADD CONSTRAINT orders_product_id_fkey
FOREIGN KEY (product_id)
REFERENCES public.products(id)
ON DELETE RESTRICT;

-- Verify the constraint was created
SELECT 
    tc.constraint_name, 
    tc.table_name, 
    kcu.column_name, 
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name 
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
  AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
  AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
  AND tc.table_name='orders'
  AND kcu.column_name='product_id';