-- =============================================================================
-- ScanDhaba Optional Demo Website Data (Idempotent)
-- Purpose: Fills "demo-dhaba" restaurant_profile, restaurant_gallery, and
--          popular menu items with realistic demo content & /demo/*.jpg photos
--          so the public landing page (/) and /menu look complete.
-- Run in:  Supabase SQL Editor (safe to re-run; preserves existing dish photos
--          and skips gallery inserts if gallery already has photos).
-- Note:    Replace placeholder contact links/numbers with your real details
--          anytime from Admin -> Settings -> Restaurant Page.
-- =============================================================================

-- 1. Fill restaurant_profile for demo-dhaba (only updates demo-dhaba)
UPDATE public.restaurant_profile rp
SET
  tagline = 'Fresh tandoori dishes, slow-cooked curries & warm hospitality',
  about = 'Welcome to Demo Dhaba — a family-run North Indian kitchen serving smoky clay-oven classics, rich dal makhani simmered overnight, and soft butter naan straight from the tandoor. Every dish is cooked fresh to order with hand-ground spices and desi ghee. Drop in with family or friends, scan the QR on your table, and enjoy a relaxed meal.',
  features = ARRAY[
    'Family seating',
    'AC Dining',
    'Live Tandoor',
    'Free Parking',
    'Takeaway',
    'UPI Accepted'
  ]::text[],
  map_url = 'https://maps.google.com/?q=Civil+Lines+Jaipur',
  whatsapp = '919876500001',
  instagram_url = 'https://instagram.com/demodhaba',
  facebook_url = 'https://facebook.com/demodhaba',
  timings = '{
    "mon": {"open": "11:00", "close": "23:00"},
    "tue": {"open": "11:00", "close": "23:00"},
    "wed": {"open": "11:00", "close": "23:00"},
    "thu": {"open": "11:00", "close": "23:00"},
    "fri": {"open": "11:00", "close": "00:30"},
    "sat": {"open": "11:00", "close": "00:30"},
    "sun": {"open": "11:00", "close": "23:30"}
  }'::jsonb,
  public_menu_enabled = true,
  public_menu_show_prices = true,
  public_menu_hide_unavailable = false,
  landing_enabled = true
FROM public.restaurants r
WHERE rp.restaurant_id = r.id
  AND r.slug = 'demo-dhaba';

-- 2. Add 4 demo gallery photos ONLY if demo-dhaba has no gallery photos yet
INSERT INTO public.restaurant_gallery (restaurant_id, image_url, sort_order)
SELECT r.id, v.image_url, v.sort_order
FROM public.restaurants r
CROSS JOIN (VALUES
  ('/demo/hero.jpg', 0),
  ('/demo/dining.jpg', 1),
  ('/demo/tandoor.jpg', 2),
  ('/demo/thali.jpg', 3)
) AS v(image_url, sort_order)
WHERE r.slug = 'demo-dhaba'
  AND NOT EXISTS (
    SELECT 1
    FROM public.restaurant_gallery g
    WHERE g.restaurant_id = r.id
  );

-- 3. Mark popular dishes & attach /demo/*.jpg photos ONLY where image_url is NULL
UPDATE public.menu_items mi
SET
  is_popular = v.is_popular,
  image_url = COALESCE(mi.image_url, v.image_url)
FROM public.restaurants r,
(VALUES
  ('Paneer Tikka',         true, '/demo/paneer-tikka.jpg'),
  ('Chicken Tikka',        true, '/demo/tandoor.jpg'),
  ('Paneer Butter Masala', true, '/demo/paneer-butter-masala.jpg'),
  ('Dal Makhani',          true, '/demo/dal-makhani.jpg'),
  ('Butter Naan',          true, '/demo/hero.jpg'),
  ('Gulab Jamun',          true, '/demo/gulab-jamun.jpg')
) AS v(item_name, is_popular, image_url)
WHERE mi.restaurant_id = r.id
  AND r.slug = 'demo-dhaba'
  AND mi.name = v.item_name;
