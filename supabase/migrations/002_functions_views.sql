-- =============================================================================
-- ScanDhaba Migration 002: Functions & Views
-- Run order: 2 of 5 (after 001_schema.sql)
-- Role: postgres (Supabase SQL Editor)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. is_member(rid uuid)
-- Returns true if the current Supabase Auth user belongs to the restaurant.
-- Used by RLS policies and Storage policies.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_member(rid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.restaurant_members rm
    WHERE rm.restaurant_id = rid
      AND rm.user_id = auth.uid()
  );
$$;

-- -----------------------------------------------------------------------------
-- 2. session_summary view (security_invoker = true)
-- Derives running bill, paid amount, balance due, payment status, and pending
-- customer UPI claim flag per table session. Never stored by hand.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.session_summary
WITH (security_invoker = true)
AS
WITH order_totals AS (
  SELECT
    o.session_id,
    COALESCE(SUM(o.total_paise), 0)::integer AS bill_paise
  FROM public.orders o
  WHERE o.status NOT IN ('cancelled', 'pending_approval')
  GROUP BY o.session_id
),
payment_totals AS (
  SELECT
    p.session_id,
    COALESCE(SUM(p.amount_paise) FILTER (WHERE p.status = 'confirmed'), 0)::integer AS paid_paise,
    BOOL_OR(p.status = 'pending') AS has_pending_payment
  FROM public.payments p
  GROUP BY p.session_id
)
SELECT
  ts.id AS session_id,
  ts.restaurant_id,
  ts.table_id,
  ts.status,
  COALESCE(ot.bill_paise, 0)::integer AS bill_paise,
  COALESCE(pt.paid_paise, 0)::integer AS paid_paise,
  GREATEST(COALESCE(ot.bill_paise, 0) - COALESCE(pt.paid_paise, 0), 0)::integer AS balance_paise,
  CASE
    WHEN COALESCE(ot.bill_paise, 0) = 0 OR COALESCE(pt.paid_paise, 0) = 0 THEN 'unpaid'
    WHEN COALESCE(pt.paid_paise, 0) >= COALESCE(ot.bill_paise, 0) THEN 'paid'
    ELSE 'part_paid'
  END AS payment_status,
  COALESCE(pt.has_pending_payment, false) AS has_pending_payment
FROM public.table_sessions ts
LEFT JOIN order_totals ot ON ot.session_id = ts.id
LEFT JOIN payment_totals pt ON pt.session_id = ts.id;

-- -----------------------------------------------------------------------------
-- 3. place_order(...)
-- Atomic server-only transaction for placing a customer order via /api/public/orders.
-- Error codes raised in exception MESSAGE:
--   INVALID_TABLE     - restaurant inactive/missing or table token invalid/inactive
--   ORDERING_PAUSED   - restaurant accept_orders is false
--   EMPTY_ORDER       - p_items is not a non-empty JSON array
--   TOO_MANY_LINES    - more than 50 lines in p_items
--   INVALID_QUANTITY  - quantity missing, non-integer, or outside 1..20
--   ITEM_UNAVAILABLE  - item missing, wrong restaurant, archived, or unavailable
--                       (DETAIL contains a JSON array of offending menu_item_ids)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.place_order(
  p_slug text,
  p_token text,
  p_items jsonb,
  p_note text DEFAULT NULL,
  p_customer_name text DEFAULT NULL,
  p_customer_phone text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_restaurant_id uuid;
  v_table_id uuid;
  v_settings public.restaurant_settings%ROWTYPE;
  v_session_id uuid;
  v_order_id uuid;
  v_order_no integer;
  v_order_status text;

  v_note text;
  v_customer_name text;
  v_customer_phone text;

  v_item_count integer;
  v_elem jsonb;
  v_menu_item_id uuid;
  v_qty_text text;
  v_qty integer;
  v_line_note text;

  v_unavailable_ids jsonb := '[]'::jsonb;

  v_subtotal_num numeric := 0;
  v_service_paise integer := 0;
  v_tax_paise integer := 0;
  v_subtotal_paise integer := 0;
  v_total_paise integer := 0;
BEGIN
  -- (a) Validate active restaurant and active table token, then (b) lock table row.
  SELECT rt.id, rt.restaurant_id
    INTO v_table_id, v_restaurant_id
  FROM public.restaurant_tables rt
  JOIN public.restaurants r ON r.id = rt.restaurant_id
  WHERE r.slug = p_slug
    AND r.is_active = true
    AND rt.qr_token = p_token
    AND rt.is_active = true
  FOR UPDATE OF rt;

  IF v_table_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_TABLE';
  END IF;

  -- (c) Load and lock restaurant_settings (also serialises order_no per restaurant).
  SELECT *
    INTO v_settings
  FROM public.restaurant_settings
  WHERE restaurant_id = v_restaurant_id
  FOR UPDATE;

  IF NOT FOUND OR v_settings.accept_orders = false THEN
    RAISE EXCEPTION 'ORDERING_PAUSED';
  END IF;

  -- (d) Validate order-level strings and p_items structure.
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'EMPTY_ORDER';
  END IF;

  v_item_count := jsonb_array_length(p_items);
  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'EMPTY_ORDER';
  END IF;

  IF v_item_count > 50 THEN
    RAISE EXCEPTION 'TOO_MANY_LINES';
  END IF;

  v_note := NULLIF(left(btrim(COALESCE(p_note, '')), 300), '');
  v_customer_name := NULLIF(left(btrim(COALESCE(p_customer_name, '')), 60), '');
  v_customer_phone := NULLIF(left(btrim(COALESCE(p_customer_phone, '')), 20), '');

  -- Temporary table for validated lines inside this transaction.
  CREATE TEMP TABLE IF NOT EXISTS _parsed_order_lines (
    seq serial,
    menu_item_id uuid,
    quantity integer NOT NULL,
    note text,
    name_snapshot text,
    unit_price_paise integer
  ) ON COMMIT DROP;
  TRUNCATE TABLE _parsed_order_lines;

  FOR v_elem IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    IF jsonb_typeof(v_elem) <> 'object' THEN
      RAISE EXCEPTION 'INVALID_QUANTITY';
    END IF;

    -- Validate quantity strictly as a JSON integer in 1..20.
    IF jsonb_typeof(v_elem->'quantity') <> 'number' THEN
      RAISE EXCEPTION 'INVALID_QUANTITY';
    END IF;
    v_qty_text := v_elem->>'quantity';
    IF v_qty_text IS NULL OR v_qty_text !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'INVALID_QUANTITY';
    END IF;
    v_qty := v_qty_text::integer;
    IF v_qty < 1 OR v_qty > 20 THEN
      RAISE EXCEPTION 'INVALID_QUANTITY';
    END IF;

    -- Parse menu_item_id safely; invalid uuid is treated as unavailable.
    BEGIN
      v_menu_item_id := (v_elem->>'menu_item_id')::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      v_menu_item_id := NULL;
    END;

    IF v_menu_item_id IS NULL THEN
      v_unavailable_ids := v_unavailable_ids || jsonb_build_array(COALESCE(v_elem->>'menu_item_id', ''));
      CONTINUE;
    END IF;

    v_line_note := NULLIF(left(btrim(COALESCE(v_elem->>'note', '')), 120), '');

    INSERT INTO _parsed_order_lines (menu_item_id, quantity, note)
    VALUES (v_menu_item_id, v_qty, v_line_note);
  END LOOP;

  -- (e) Load all requested items belonging to this restaurant and check availability.
  SELECT COALESCE(jsonb_agg(DISTINCT l.menu_item_id::text), '[]'::jsonb)
    INTO v_unavailable_ids
  FROM (
    SELECT val::text AS menu_item_id
    FROM jsonb_array_elements_text(v_unavailable_ids) AS val
    UNION
    SELECT pol.menu_item_id::text
    FROM _parsed_order_lines pol
    LEFT JOIN public.menu_items mi
      ON mi.id = pol.menu_item_id
     AND mi.restaurant_id = v_restaurant_id
    WHERE mi.id IS NULL
       OR mi.is_archived = true
       OR mi.is_available = false
  ) l;

  IF jsonb_array_length(v_unavailable_ids) > 0 THEN
    RAISE EXCEPTION 'ITEM_UNAVAILABLE'
      USING DETAIL = v_unavailable_ids::text;
  END IF;

  -- Populate snapshots from database prices (never trust browser prices).
  UPDATE _parsed_order_lines pol
  SET name_snapshot = mi.name,
      unit_price_paise = mi.price_paise
  FROM public.menu_items mi
  WHERE mi.id = pol.menu_item_id
    AND mi.restaurant_id = v_restaurant_id;

  -- (f) Find open session for this table, or create one safely.
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, customer_name, customer_phone)
  VALUES (v_restaurant_id, v_table_id, 'open', v_customer_name, v_customer_phone)
  ON CONFLICT (table_id) WHERE status = 'open' DO NOTHING;

  SELECT id
    INTO v_session_id
  FROM public.table_sessions
  WHERE table_id = v_table_id
    AND status = 'open'
  FOR UPDATE;

  -- Save customer_name / customer_phone only if provided and not yet set on the session.
  IF v_customer_name IS NOT NULL OR v_customer_phone IS NOT NULL THEN
    UPDATE public.table_sessions
    SET customer_name = COALESCE(customer_name, v_customer_name),
        customer_phone = COALESCE(customer_phone, v_customer_phone)
    WHERE id = v_session_id;
  END IF;

  -- (g) Calculate totals using numeric arithmetic and round-half-up to whole paise.
  SELECT COALESCE(SUM(quantity::numeric * unit_price_paise::numeric), 0)
    INTO v_subtotal_num
  FROM _parsed_order_lines;

  v_subtotal_paise := v_subtotal_num::integer;
  -- PostgreSQL round(numeric, 0) uses round-half-away-from-zero (half up for >= 0).
  v_service_paise := round((v_subtotal_num * v_settings.service_charge_percent) / 100.0, 0)::integer;

  IF v_settings.tax_enabled THEN
    IF v_settings.prices_include_tax THEN
      v_tax_paise := round(
        v_subtotal_num - (v_subtotal_num / (1.0 + (v_settings.tax_percent / 100.0))),
        0
      )::integer;
      v_total_paise := v_subtotal_paise + v_service_paise;
    ELSE
      v_tax_paise := round((v_subtotal_num * v_settings.tax_percent) / 100.0, 0)::integer;
      v_total_paise := v_subtotal_paise + v_tax_paise + v_service_paise;
    END IF;
  ELSE
    v_tax_paise := 0;
    v_total_paise := v_subtotal_paise + v_service_paise;
  END IF;

  -- (h) Assign next order_no for this restaurant (safe under restaurant_settings lock).
  SELECT COALESCE(MAX(order_no), 0) + 1
    INTO v_order_no
  FROM public.orders
  WHERE restaurant_id = v_restaurant_id;

  v_order_status := CASE
    WHEN v_settings.require_approval THEN 'pending_approval'
    ELSE 'new'
  END;

  -- (i) Insert order and order_items.
  INSERT INTO public.orders (
    restaurant_id,
    session_id,
    order_no,
    status,
    note,
    subtotal_paise,
    tax_paise,
    service_paise,
    total_paise
  )
  VALUES (
    v_restaurant_id,
    v_session_id,
    v_order_no,
    v_order_status,
    v_note,
    v_subtotal_paise,
    v_tax_paise,
    v_service_paise,
    v_total_paise
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (
    order_id,
    menu_item_id,
    name_snapshot,
    unit_price_paise,
    quantity,
    note
  )
  SELECT
    v_order_id,
    pol.menu_item_id,
    pol.name_snapshot,
    pol.unit_price_paise,
    pol.quantity,
    pol.note
  FROM _parsed_order_lines pol
  ORDER BY pol.seq;

  -- (j) Return summary payload.
  RETURN jsonb_build_object(
    'session_id', v_session_id,
    'order_id', v_order_id,
    'order_no', v_order_no,
    'status', v_order_status,
    'subtotal_paise', v_subtotal_paise,
    'tax_paise', v_tax_paise,
    'service_paise', v_service_paise,
    'total_paise', v_total_paise
  );
END;
$$;

-- (k) Lock down place_order to service_role only (called from Next.js server routes).
REVOKE EXECUTE ON FUNCTION public.place_order(text, text, jsonb, text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.place_order(text, text, jsonb, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.place_order(text, text, jsonb, text, text, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.place_order(text, text, jsonb, text, text, text) TO service_role;
