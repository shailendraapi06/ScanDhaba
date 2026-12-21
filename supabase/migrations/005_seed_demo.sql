-- =============================================================================
-- ScanDhaba Migration 005: Seed Demo Data (Idempotent)
-- Run order: 5 of 5 (after 004_storage.sql)
-- Role: postgres (Supabase SQL Editor)
--
-- Creates:
--   1. "Demo Dhaba" (slug: demo-dhaba) — 6 tables, 5 categories, 14 menu items
--   2. "Test Cafe"  (slug: test-cafe)  — 2 tables, 2 categories, 3 menu items
--      (second restaurant strictly for multi-tenant isolation testing)
-- Does NOT create auth users (see 006_link_admin_user.sql.example).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Demo Dhaba
-- -----------------------------------------------------------------------------
INSERT INTO public.restaurants (name, slug, phone, address, is_active)
VALUES (
  'Demo Dhaba',
  'demo-dhaba',
  '+91 98765 00001',
  '12 Station Road, Civil Lines, Jaipur',
  true
)
ON CONFLICT (slug) DO NOTHING;

-- Update auto-created settings row for Demo Dhaba.
UPDATE public.restaurant_settings
SET
  upi_id = 'demo@upi',
  online_payment_enabled = true,
  counter_payment_enabled = true,
  tax_enabled = true,
  tax_percent = 5.00,
  prices_include_tax = false,
  service_charge_percent = 0.00,
  accept_orders = true,
  require_approval = false,
  sound_alerts = true
WHERE restaurant_id = (SELECT id FROM public.restaurants WHERE slug = 'demo-dhaba');

-- Tables: Table 1 .. Table 6
INSERT INTO public.restaurant_tables (restaurant_id, label, sort_order)
SELECT r.id, 'Table ' || g.n, g.n
FROM public.restaurants r
CROSS JOIN generate_series(1, 6) AS g(n)
WHERE r.slug = 'demo-dhaba'
ON CONFLICT (restaurant_id, label) DO NOTHING;

-- Categories: Starters, Main Course, Breads, Drinks, Desserts
INSERT INTO public.menu_categories (restaurant_id, name, sort_order)
SELECT r.id, c.name, c.sort_order
FROM public.restaurants r
CROSS JOIN (VALUES
  ('Starters', 1),
  ('Main Course', 2),
  ('Breads', 3),
  ('Drinks', 4),
  ('Desserts', 5)
) AS c(name, sort_order)
WHERE r.slug = 'demo-dhaba'
ON CONFLICT (restaurant_id, name) DO NOTHING;

-- Menu Items (14 realistic Indian dishes; Cold Coffee is out of stock)
INSERT INTO public.menu_items (
  restaurant_id,
  category_id,
  name,
  description,
  price_paise,
  image_url,
  is_veg,
  is_popular,
  is_available,
  is_archived,
  sort_order
)
SELECT
  r.id,
  mc.id,
  v.name,
  v.description,
  v.price_paise,
  NULL,
  v.is_veg,
  v.is_popular,
  v.is_available,
  false,
  v.sort_order
FROM public.restaurants r
JOIN (VALUES
  ('Starters',    'Paneer Tikka',         'Char-grilled cottage cheese cubes with mint chutney.',    22000, true,  true,  true,  1),
  ('Starters',    'Veg Manchurian',       'Crispy vegetable balls tossed in Indo-Chinese sauce.',    18000, true,  false, true,  2),
  ('Starters',    'Chicken Tikka',        'Smoky spiced boneless chicken from the tandoor.',         26000, false, false, true,  3),
  ('Main Course', 'Paneer Butter Masala', 'Soft paneer simmered in creamy tomato-cashew gravy.',     26000, true,  true,  true,  1),
  ('Main Course', 'Dal Makhani',          'Slow-cooked black lentils finished with butter & cream.', 22000, true,  false, true,  2),
  ('Main Course', 'Chicken Curry',        'Homestyle spiced chicken gravy with onion and tomato.',   28000, false, false, true,  3),
  ('Main Course', 'Veg Biryani',          'Fragrant basmati rice layered with spiced vegetables.',   20000, true,  false, true,  4),
  ('Breads',      'Butter Naan',          'Tandoor-baked leavened flatbread brushed with butter.',    4500, true,  false, true,  1),
  ('Breads',      'Tandoori Roti',        'Whole wheat flatbread baked fresh in clay oven.',          2500, true,  false, true,  2),
  ('Breads',      'Garlic Naan',          'Soft naan topped with roasted garlic and coriander.',      6000, true,  false, true,  3),
  ('Drinks',      'Masala Chai',          'Freshly brewed Assam tea with ginger and cardamom.',       2000, true,  false, true,  1),
  ('Drinks',      'Cold Coffee',          'Chilled blended coffee with milk and cream.',              8000, true,  false, false, 2),
  ('Drinks',      'Fresh Lime Soda',      'Refreshing sweet and salted sparkling lime cooler.',       6000, true,  false, true,  3),
  ('Desserts',    'Gulab Jamun',          'Two warm milk dumplings soaked in saffron syrup.',         8000, true,  false, true,  1)
) AS v(category_name, name, description, price_paise, is_veg, is_popular, is_available, sort_order)
  ON true
JOIN public.menu_categories mc
  ON mc.restaurant_id = r.id
 AND mc.name = v.category_name
WHERE r.slug = 'demo-dhaba'
  AND NOT EXISTS (
    SELECT 1
    FROM public.menu_items existing
    WHERE existing.restaurant_id = r.id
      AND existing.name = v.name
  );

-- -----------------------------------------------------------------------------
-- 2. Test Cafe (for multi-tenant isolation testing only)
-- -----------------------------------------------------------------------------
INSERT INTO public.restaurants (name, slug, phone, address, is_active)
VALUES (
  'Test Cafe',
  'test-cafe',
  '+91 98765 00002',
  '25 Park Street, Isolation Test Block',
  true
)
ON CONFLICT (slug) DO NOTHING;

UPDATE public.restaurant_settings
SET
  upi_id = 'testcafe@upi',
  online_payment_enabled = true,
  counter_payment_enabled = true,
  tax_enabled = false,
  tax_percent = 0.00,
  prices_include_tax = false,
  service_charge_percent = 0.00,
  accept_orders = true,
  require_approval = false,
  sound_alerts = true
WHERE restaurant_id = (SELECT id FROM public.restaurants WHERE slug = 'test-cafe');

INSERT INTO public.restaurant_tables (restaurant_id, label, sort_order)
SELECT r.id, 'Table ' || g.n, g.n
FROM public.restaurants r
CROSS JOIN generate_series(1, 2) AS g(n)
WHERE r.slug = 'test-cafe'
ON CONFLICT (restaurant_id, label) DO NOTHING;

INSERT INTO public.menu_categories (restaurant_id, name, sort_order)
SELECT r.id, c.name, c.sort_order
FROM public.restaurants r
CROSS JOIN (VALUES
  ('Snacks', 1),
  ('Beverages', 2)
) AS c(name, sort_order)
WHERE r.slug = 'test-cafe'
ON CONFLICT (restaurant_id, name) DO NOTHING;

INSERT INTO public.menu_items (
  restaurant_id,
  category_id,
  name,
  description,
  price_paise,
  image_url,
  is_veg,
  is_popular,
  is_available,
  is_archived,
  sort_order
)
SELECT
  r.id,
  mc.id,
  v.name,
  v.description,
  v.price_paise,
  NULL,
  v.is_veg,
  v.is_popular,
  v.is_available,
  false,
  v.sort_order
FROM public.restaurants r
JOIN (VALUES
  ('Snacks',    'Veg Sandwich', 'Grilled club sandwich with chutney.', 10000, true, true,  true, 1),
  ('Snacks',    'French Fries', 'Salted crispy golden potato fries.',   9000, true, false, true, 2),
  ('Beverages', 'Black Coffee', 'Freshly brewed hot black coffee.',     7000, true, false, true, 1)
) AS v(category_name, name, description, price_paise, is_veg, is_popular, is_available, sort_order)
  ON true
JOIN public.menu_categories mc
  ON mc.restaurant_id = r.id
 AND mc.name = v.category_name
WHERE r.slug = 'test-cafe'
  AND NOT EXISTS (
    SELECT 1
    FROM public.menu_items existing
    WHERE existing.restaurant_id = r.id
      AND existing.name = v.name
  );
