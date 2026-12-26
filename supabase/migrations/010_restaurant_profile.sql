-- =============================================================================
-- ScanDhaba Migration 010: Restaurant Profile & Gallery (V2 / M12)
-- Run order: 10 (after 001-005 and 007-009; run once in Supabase SQL Editor)
-- Role: postgres (Supabase SQL Editor)
--
-- Creates:
--   1. public.restaurant_profile  (1:1 with restaurants; auto-created + backfilled)
--   2. public.restaurant_gallery  (max 10 photos per restaurant via trigger)
--   3. RLS policies scoped by public.is_member(restaurant_id); no anon access
--
-- Does NOT modify any V1 tables, columns, policies, or functions (except adding
-- an AFTER INSERT trigger on public.restaurants to auto-create profile rows).
-- Phone and address remain strictly on public.restaurants (single source).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. restaurant_profile (exactly one row per restaurant)
-- -----------------------------------------------------------------------------
CREATE TABLE public.restaurant_profile (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  tagline text CHECK (tagline IS NULL OR (char_length(tagline) > 0 AND char_length(tagline) <= 120)),
  about text CHECK (about IS NULL OR (char_length(about) > 0 AND char_length(about) <= 1500)),
  features text[] NOT NULL DEFAULT '{}'::text[] CHECK (cardinality(features) <= 12),
  map_url text CHECK (map_url IS NULL OR (map_url ~ '^https://' AND char_length(map_url) <= 500)),
  whatsapp text CHECK (whatsapp IS NULL OR whatsapp ~ '^[0-9]{8,15}$'),
  instagram_url text CHECK (instagram_url IS NULL OR (instagram_url ~ '^https://' AND char_length(instagram_url) <= 300)),
  facebook_url text CHECK (facebook_url IS NULL OR (facebook_url ~ '^https://' AND char_length(facebook_url) <= 300)),
  timings jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(timings) = 'object'),
  gstin text CHECK (gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  fssai text CHECK (fssai IS NULL OR fssai ~ '^[0-9]{14}$'),
  bill_prefix text NOT NULL DEFAULT 'SD' CHECK (bill_prefix ~ '^[A-Z0-9]{1,6}$'),
  bill_footer text CHECK (bill_footer IS NULL OR (char_length(bill_footer) > 0 AND char_length(bill_footer) <= 120)),
  tax_label text NOT NULL DEFAULT 'Tax' CHECK (tax_label IN ('Tax', 'GST')),
  show_gst_split boolean NOT NULL DEFAULT false,
  public_menu_enabled boolean NOT NULL DEFAULT true,
  public_menu_show_prices boolean NOT NULL DEFAULT true,
  public_menu_hide_unavailable boolean NOT NULL DEFAULT false,
  landing_enabled boolean NOT NULL DEFAULT true,
  business_day_start time NOT NULL DEFAULT '00:00',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_restaurant_profile_updated_at
  BEFORE UPDATE ON public.restaurant_profile
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Automatically create a default profile row when a restaurant is inserted.
CREATE OR REPLACE FUNCTION public.create_default_restaurant_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.restaurant_profile (restaurant_id)
  VALUES (NEW.id)
  ON CONFLICT (restaurant_id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_default_restaurant_profile() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_restaurants_create_profile
  AFTER INSERT ON public.restaurants
  FOR EACH ROW
  EXECUTE FUNCTION public.create_default_restaurant_profile();

-- Backfill a default profile row for every existing restaurant.
INSERT INTO public.restaurant_profile (restaurant_id)
SELECT r.id
FROM public.restaurants r
ON CONFLICT (restaurant_id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. restaurant_gallery (max 10 photos per restaurant)
-- Files live in existing bucket menu-images at {restaurant_id}/gallery/{uuid}.webp
-- -----------------------------------------------------------------------------
CREATE TABLE public.restaurant_gallery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  image_url text NOT NULL CHECK (char_length(btrim(image_url)) > 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_restaurant_gallery_restaurant_sort
  ON public.restaurant_gallery (restaurant_id, sort_order);

-- Serialise concurrent gallery inserts by locking the restaurant's profile row.
CREATE OR REPLACE FUNCTION public.enforce_restaurant_gallery_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM 1
  FROM public.restaurant_profile
  WHERE restaurant_id = NEW.restaurant_id
  FOR UPDATE;

  SELECT COUNT(*)::integer INTO v_count
  FROM public.restaurant_gallery
  WHERE restaurant_id = NEW.restaurant_id;

  IF v_count >= 10 THEN
    RAISE EXCEPTION 'GALLERY_FULL';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_restaurant_gallery_limit() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_restaurant_gallery_limit
  BEFORE INSERT ON public.restaurant_gallery
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_restaurant_gallery_limit();

-- -----------------------------------------------------------------------------
-- 3. Row Level Security & Grants
-- -----------------------------------------------------------------------------
ALTER TABLE public.restaurant_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_gallery ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.restaurant_profile FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.restaurant_gallery FROM PUBLIC, anon, authenticated;

GRANT SELECT, UPDATE ON public.restaurant_profile TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.restaurant_gallery TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.restaurant_profile, public.restaurant_gallery TO service_role;

-- restaurant_profile: members can SELECT and UPDATE only (no INSERT/DELETE)
CREATE POLICY restaurant_profile_select_member
  ON public.restaurant_profile FOR SELECT TO authenticated
  USING (public.is_member(restaurant_id));

CREATE POLICY restaurant_profile_update_member
  ON public.restaurant_profile FOR UPDATE TO authenticated
  USING (public.is_member(restaurant_id))
  WITH CHECK (public.is_member(restaurant_id));

-- restaurant_gallery: full CRUD for members of that restaurant
CREATE POLICY restaurant_gallery_select_member
  ON public.restaurant_gallery FOR SELECT TO authenticated
  USING (public.is_member(restaurant_id));

CREATE POLICY restaurant_gallery_insert_member
  ON public.restaurant_gallery FOR INSERT TO authenticated
  WITH CHECK (public.is_member(restaurant_id));

CREATE POLICY restaurant_gallery_update_member
  ON public.restaurant_gallery FOR UPDATE TO authenticated
  USING (public.is_member(restaurant_id))
  WITH CHECK (public.is_member(restaurant_id));

CREATE POLICY restaurant_gallery_delete_member
  ON public.restaurant_gallery FOR DELETE TO authenticated
  USING (public.is_member(restaurant_id));
