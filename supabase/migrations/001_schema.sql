-- =============================================================================
-- ScanDhaba Migration 001: Schema, Constraints, Indexes, Triggers
-- Run order: 1 of 5 (run first on an empty Supabase PostgreSQL project)
-- Role: postgres (Supabase SQL Editor)
-- =============================================================================

-- Ensure pgcrypto is available for gen_random_bytes() (already installed in
-- Supabase's `extensions` schema, which is on the SQL Editor's search_path).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Ensure gen_random_uuid() and updated_at trigger helper exist.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. restaurants
-- -----------------------------------------------------------------------------
CREATE TABLE public.restaurants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  logo_url text,
  phone text,
  address text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 2. restaurant_members
-- Links Supabase Auth users to restaurants (role: owner | staff).
-- -----------------------------------------------------------------------------
CREATE TABLE public.restaurant_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'staff')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, user_id)
);

-- -----------------------------------------------------------------------------
-- 3. restaurant_settings (one row per restaurant)
-- -----------------------------------------------------------------------------
CREATE TABLE public.restaurant_settings (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  upi_id text,
  online_payment_enabled boolean NOT NULL DEFAULT true,
  counter_payment_enabled boolean NOT NULL DEFAULT true,
  tax_enabled boolean NOT NULL DEFAULT false,
  tax_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (tax_percent >= 0 AND tax_percent <= 100),
  prices_include_tax boolean NOT NULL DEFAULT false,
  service_charge_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (service_charge_percent >= 0 AND service_charge_percent <= 100),
  accept_orders boolean NOT NULL DEFAULT true,
  require_approval boolean NOT NULL DEFAULT false,
  sound_alerts boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Automatically create a default settings row when a restaurant is inserted.
CREATE OR REPLACE FUNCTION public.create_default_restaurant_settings()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.restaurant_settings (restaurant_id)
  VALUES (NEW.id)
  ON CONFLICT (restaurant_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_restaurants_create_settings
  AFTER INSERT ON public.restaurants
  FOR EACH ROW
  EXECUTE FUNCTION public.create_default_restaurant_settings();

CREATE TRIGGER trg_restaurant_settings_updated_at
  BEFORE UPDATE ON public.restaurant_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. restaurant_tables
-- -----------------------------------------------------------------------------
CREATE TABLE public.restaurant_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  label text NOT NULL,
  qr_token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, label),
  UNIQUE (id, restaurant_id)
);

-- -----------------------------------------------------------------------------
-- 5. menu_categories
-- -----------------------------------------------------------------------------
CREATE TABLE public.menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, name),
  UNIQUE (id, restaurant_id)
);

-- -----------------------------------------------------------------------------
-- 6. menu_items
-- Composite FK ensures a menu item cannot reference another restaurant's category.
-- -----------------------------------------------------------------------------
CREATE TABLE public.menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  category_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  price_paise integer NOT NULL CHECK (price_paise >= 0),
  image_url text,
  is_veg boolean NOT NULL DEFAULT true,
  is_popular boolean NOT NULL DEFAULT false,
  is_available boolean NOT NULL DEFAULT true,
  is_archived boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (category_id, restaurant_id)
    REFERENCES public.menu_categories(id, restaurant_id)
    ON DELETE RESTRICT
);

-- -----------------------------------------------------------------------------
-- 7. table_sessions
-- Composite FK ensures a session cannot reference another restaurant's table.
-- Partial unique index enforces at most ONE open session per table.
-- -----------------------------------------------------------------------------
CREATE TABLE public.table_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  closed_reason text,
  customer_name text,
  customer_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, restaurant_id),
  FOREIGN KEY (table_id, restaurant_id)
    REFERENCES public.restaurant_tables(id, restaurant_id)
    ON DELETE RESTRICT
);

CREATE UNIQUE INDEX uq_table_sessions_one_open_per_table
  ON public.table_sessions (table_id)
  WHERE status = 'open';

-- -----------------------------------------------------------------------------
-- 8. orders
-- Composite FK ensures an order cannot reference another restaurant's session.
-- -----------------------------------------------------------------------------
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  session_id uuid NOT NULL,
  order_no integer NOT NULL,
  status text NOT NULL CHECK (status IN ('pending_approval', 'new', 'preparing', 'served', 'cancelled')),
  note text,
  subtotal_paise integer NOT NULL CHECK (subtotal_paise >= 0),
  tax_paise integer NOT NULL CHECK (tax_paise >= 0),
  service_paise integer NOT NULL CHECK (service_paise >= 0),
  total_paise integer NOT NULL CHECK (total_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, order_no),
  FOREIGN KEY (session_id, restaurant_id)
    REFERENCES public.table_sessions(id, restaurant_id)
    ON DELETE RESTRICT
);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. order_items
-- Snapshots name and unit_price_paise at order time so menu edits never alter history.
-- -----------------------------------------------------------------------------
CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL REFERENCES public.menu_items(id) ON DELETE RESTRICT,
  name_snapshot text NOT NULL,
  unit_price_paise integer NOT NULL CHECK (unit_price_paise >= 0),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 10. payments
-- Composite FK ensures a payment cannot reference another restaurant's session.
-- status has NO default — callers must set it explicitly.
-- -----------------------------------------------------------------------------
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  session_id uuid NOT NULL,
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  method text NOT NULL CHECK (method IN ('cash', 'upi_counter', 'upi_online')),
  status text NOT NULL CHECK (status IN ('pending', 'confirmed', 'rejected')),
  gateway_ref text,
  created_by uuid REFERENCES auth.users(id),
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (session_id, restaurant_id)
    REFERENCES public.table_sessions(id, restaurant_id)
    ON DELETE RESTRICT
);

CREATE UNIQUE INDEX uq_payments_gateway_ref
  ON public.payments (gateway_ref)
  WHERE gateway_ref IS NOT NULL;

-- -----------------------------------------------------------------------------
-- Indexes (TRD §6 + supporting lookups)
-- -----------------------------------------------------------------------------
CREATE INDEX idx_orders_restaurant_session ON public.orders (restaurant_id, session_id);
CREATE INDEX idx_table_sessions_restaurant_status ON public.table_sessions (restaurant_id, status);
CREATE INDEX idx_payments_session ON public.payments (session_id);
CREATE INDEX idx_menu_items_restaurant_category ON public.menu_items (restaurant_id, category_id);
CREATE INDEX idx_restaurant_members_user ON public.restaurant_members (user_id);
CREATE INDEX idx_order_items_order ON public.order_items (order_id);
