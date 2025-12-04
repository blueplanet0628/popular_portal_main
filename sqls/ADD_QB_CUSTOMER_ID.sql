-- Add QB customer ID to profiles table
ALTER TABLE IF EXISTS profiles
ADD COLUMN IF NOT EXISTS qb_customer_id TEXT;

-- Add QB item IDs to products table (optional, for tracking)
ALTER TABLE IF EXISTS products
ADD COLUMN IF NOT EXISTS qb_item_id TEXT;

-- Create index for faster lookup
CREATE INDEX IF NOT EXISTS idx_profiles_qb_customer_id ON profiles(qb_customer_id);
CREATE INDEX IF NOT EXISTS idx_products_qb_item_id ON products(qb_item_id);
