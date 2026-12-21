-- =============================================================================
-- ⚠️ WARNING: DEV-ONLY DESTRUCTIVE RESET SCRIPT ⚠️
--
-- DO NOT run this on production or any database with real restaurant data!
-- This script DROPS all ScanDhaba tables, views, functions, and menu-images
-- storage policies so migrations 001-005 can be re-run cleanly during dev.
-- It does NOT touch auth.users or delete the storage bucket row.
-- =============================================================================

-- Drop Storage policies created in 004_storage.sql
DROP POLICY IF EXISTS menu_images_insert_member ON storage.objects;
DROP POLICY IF EXISTS menu_images_update_member ON storage.objects;
DROP POLICY IF EXISTS menu_images_delete_member ON storage.objects;

-- Drop view first
DROP VIEW IF EXISTS public.session_summary;

-- Drop tables in dependency-safe order (CASCADE handles triggers/policies/indexes)
DROP TABLE IF EXISTS public.payments CASCADE;
DROP TABLE IF EXISTS public.order_items CASCADE;
DROP TABLE IF EXISTS public.orders CASCADE;
DROP TABLE IF EXISTS public.table_sessions CASCADE;
DROP TABLE IF EXISTS public.menu_items CASCADE;
DROP TABLE IF EXISTS public.menu_categories CASCADE;
DROP TABLE IF EXISTS public.restaurant_tables CASCADE;
DROP TABLE IF EXISTS public.restaurant_settings CASCADE;
DROP TABLE IF EXISTS public.restaurant_members CASCADE;
DROP TABLE IF EXISTS public.restaurants CASCADE;

-- Drop functions created in 001 and 002
DROP FUNCTION IF EXISTS public.place_order(text, text, jsonb, text, text, text);
DROP FUNCTION IF EXISTS public.is_member(uuid);
DROP FUNCTION IF EXISTS public.create_default_restaurant_settings();
DROP FUNCTION IF EXISTS public.set_updated_at();
