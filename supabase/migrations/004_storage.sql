-- =============================================================================
-- ScanDhaba Migration 004: Storage Bucket & Policies (menu-images)
-- Run order: 4 of 5 (after 003_rls_grants_realtime.sql)
-- Role: postgres (Supabase SQL Editor)
-- =============================================================================

-- Public bucket for menu dish photos (2 MB max, WebP / JPEG / PNG only).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'menu-images',
  'menu-images',
  true,
  2097152, -- 2 MB
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO NOTHING;

-- Object path convention: {restaurant_id}/{filename}
-- Safely validate the first folder matches a UUID regex before casting so
-- invalid paths simply evaluate to false instead of raising a cast error.
CREATE POLICY menu_images_insert_member
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'menu-images'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY menu_images_update_member
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'menu-images'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_member(((storage.foldername(name))[1])::uuid)
  )
  WITH CHECK (
    bucket_id = 'menu-images'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY menu_images_delete_member
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'menu-images'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_member(((storage.foldername(name))[1])::uuid)
  );
