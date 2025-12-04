-- =====================================================
-- SAMPLE CLIENTS DATA
-- =====================================================
-- Insert sample client/brand data for testing
-- Run this after CLIENTS_TABLE.sql
-- =====================================================

INSERT INTO public.clients (brand_name, contact_name, email, phone, status) VALUES
  ('Luxe Beauty Co', 'Sarah Johnson', 'sarah@luxebeauty.com', '+1-555-0101', 'Active'),
  ('Nature Pure Cosmetics', 'James Wilson', 'james@naturepure.com', '+1-555-0102', 'Active'),
  ('Radiant Skin Labs', 'Maria Garcia', 'maria@radiantskin.com', '+1-555-0103', 'Active'),
  ('Gold Elegance', 'Michael Chen', 'michael@goldeleg.com', '+1-555-0104', 'Active'),
  ('Organic Dreams', 'Emma Thompson', 'emma@organicdreams.com', '+1-555-0105', 'Active'),
  ('Diamond Finish', 'David Kumar', 'david@diamondfinish.com', '+1-555-0106', 'Active'),
  ('Aurora Wellness', 'Lisa Anderson', 'lisa@aurorawellness.com', '+1-555-0107', 'Active'),
  ('Velvet Beauty Studio', 'Robert Martinez', 'robert@velvetbeauty.com', '+1-555-0108', 'Active')
ON CONFLICT DO NOTHING;