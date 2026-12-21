-- =============================================================================
-- ScanDhaba Migration 003: Row Level Security, Grants & Realtime
-- Run order: 3 of 5 (after 002_functions_views.sql)
-- Role: postgres (Supabase SQL Editor)
--
-- Note: Status-transition rules (order status flow, payment confirmation,
-- closing tables) will be enforced in server API routes / functions in later
-- modules (M7-M9).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Enable RLS on every business table
-- -----------------------------------------------------------------------------
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 2. Revoke ALL access from anon (existing & future objects in public schema)
-- Customers never access the database directly; they go through /api/public/*.
-- -----------------------------------------------------------------------------
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM anon;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;

-- -----------------------------------------------------------------------------
-- 3. Explicit grants for authenticated role (paired with RLS policies below)
-- Reset first so only intended operations are permitted.
-- -----------------------------------------------------------------------------
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM authenticated;

GRANT SELECT, UPDATE ON public.restaurants TO authenticated;
GRANT SELECT ON public.restaurant_members TO authenticated;
GRANT SELECT, UPDATE ON public.restaurant_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.restaurant_tables TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.menu_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.menu_items TO authenticated;
GRANT SELECT, UPDATE ON public.table_sessions TO authenticated;
GRANT SELECT, UPDATE ON public.orders TO authenticated;
GRANT SELECT ON public.order_items TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.payments TO authenticated;
GRANT SELECT ON public.session_summary TO authenticated;

-- Allow authenticated users to evaluate is_member() inside RLS policies.
GRANT EXECUTE ON FUNCTION public.is_member(uuid) TO authenticated;

-- Ensure place_order remains strictly service_role only.
REVOKE EXECUTE ON FUNCTION public.place_order(text, text, jsonb, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_order(text, text, jsonb, text, text, text) TO service_role;

-- -----------------------------------------------------------------------------
-- 4. RLS Policies for authenticated users (multi-tenant isolation via is_member)
-- -----------------------------------------------------------------------------

-- restaurants: SELECT, UPDATE for members (no INSERT, no DELETE)
CREATE POLICY restaurants_select_member
  ON public.restaurants FOR SELECT TO authenticated
  USING (public.is_member(id));

CREATE POLICY restaurants_update_member
  ON public.restaurants FOR UPDATE TO authenticated
  USING (public.is_member(id))
  WITH CHECK (public.is_member(id));

-- restaurant_members: SELECT own rows only (no INSERT/UPDATE/DELETE)
CREATE POLICY restaurant_members_select_own
  ON public.restaurant_members FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- restaurant_settings: SELECT, UPDATE for members
CREATE POLICY restaurant_settings_select_member
  ON public.restaurant_settings FOR SELECT TO authenticated
  USING (public.is_member(restaurant_id));

CREATE POLICY restaurant_settings_update_member
  ON public.restaurant_settings FOR UPDATE TO authenticated
  USING (public.is_member(restaurant_id))
  WITH CHECK (public.is_member(restaurant_id));

-- restaurant_tables: full CRUD for members
CREATE POLICY restaurant_tables_select_member
  ON public.restaurant_tables FOR SELECT TO authenticated
  USING (public.is_member(restaurant_id));

CREATE POLICY restaurant_tables_insert_member
  ON public.restaurant_tables FOR INSERT TO authenticated
  WITH CHECK (public.is_member(restaurant_id));

CREATE POLICY restaurant_tables_update_member
  ON public.restaurant_tables FOR UPDATE TO authenticated
  USING (public.is_member(restaurant_id))
  WITH CHECK (public.is_member(restaurant_id));

CREATE POLICY restaurant_tables_delete_member
  ON public.restaurant_tables FOR DELETE TO authenticated
  USING (public.is_member(restaurant_id));

-- menu_categories: full CRUD for members
CREATE POLICY menu_categories_select_member
  ON public.menu_categories FOR SELECT TO authenticated
  USING (public.is_member(restaurant_id));

CREATE POLICY menu_categories_insert_member
  ON public.menu_categories FOR INSERT TO authenticated
  WITH CHECK (public.is_member(restaurant_id));

CREATE POLICY menu_categories_update_member
  ON public.menu_categories FOR UPDATE TO authenticated
  USING (public.is_member(restaurant_id))
  WITH CHECK (public.is_member(restaurant_id));

CREATE POLICY menu_categories_delete_member
  ON public.menu_categories FOR DELETE TO authenticated
  USING (public.is_member(restaurant_id));

-- menu_items: full CRUD for members
CREATE POLICY menu_items_select_member
  ON public.menu_items FOR SELECT TO authenticated
  USING (public.is_member(restaurant_id));

CREATE POLICY menu_items_insert_member
  ON public.menu_items FOR INSERT TO authenticated
  WITH CHECK (public.is_member(restaurant_id));

CREATE POLICY menu_items_update_member
  ON public.menu_items FOR UPDATE TO authenticated
  USING (public.is_member(restaurant_id))
  WITH CHECK (public.is_member(restaurant_id));

CREATE POLICY menu_items_delete_member
  ON public.menu_items FOR DELETE TO authenticated
  USING (public.is_member(restaurant_id));

-- table_sessions: SELECT, UPDATE for members (created by place_order)
CREATE POLICY table_sessions_select_member
  ON public.table_sessions FOR SELECT TO authenticated
  USING (public.is_member(restaurant_id));

CREATE POLICY table_sessions_update_member
  ON public.table_sessions FOR UPDATE TO authenticated
  USING (public.is_member(restaurant_id))
  WITH CHECK (public.is_member(restaurant_id));

-- orders: SELECT, UPDATE for members (created by place_order; no DELETE)
CREATE POLICY orders_select_member
  ON public.orders FOR SELECT TO authenticated
  USING (public.is_member(restaurant_id));

CREATE POLICY orders_update_member
  ON public.orders FOR UPDATE TO authenticated
  USING (public.is_member(restaurant_id))
  WITH CHECK (public.is_member(restaurant_id));

-- order_items: SELECT only via parent order membership
CREATE POLICY order_items_select_member
  ON public.order_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = order_items.order_id
        AND public.is_member(o.restaurant_id)
    )
  );

-- payments: SELECT, INSERT, UPDATE for members (no DELETE)
CREATE POLICY payments_select_member
  ON public.payments FOR SELECT TO authenticated
  USING (public.is_member(restaurant_id));

CREATE POLICY payments_insert_member
  ON public.payments FOR INSERT TO authenticated
  WITH CHECK (public.is_member(restaurant_id));

CREATE POLICY payments_update_member
  ON public.payments FOR UPDATE TO authenticated
  USING (public.is_member(restaurant_id))
  WITH CHECK (public.is_member(restaurant_id));

-- -----------------------------------------------------------------------------
-- 5. Supabase Realtime (Admin live updates; RLS applies automatically)
-- -----------------------------------------------------------------------------
ALTER TABLE public.orders REPLICA IDENTITY FULL;
ALTER TABLE public.payments REPLICA IDENTITY FULL;
ALTER TABLE public.table_sessions REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'payments'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'table_sessions'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.table_sessions;
    END IF;
  END IF;
END;
$$;
