-- =============================================================================
-- ScanDhaba Migration 011: Bills (V2 / M14)
-- Run order: 11 (after 001-005 and 007-010).
-- IMPORTANT: Run ONCE in the Supabase SQL Editor, AFTER taking a backup in
--            production. Never re-run on a live database after edits.
-- Role: postgres (Supabase SQL Editor)
--
-- Creates / updates:
--   1. public.bill_counters      (atomic per-restaurant sequential counter;
--                                 RLS enabled, NO policies, no client grants)
--   2. public.table_sessions     (adds bill_no integer, bill_prefix text,
--                                 backfills existing rows 1..n, sets NOT NULL,
--                                 adds UNIQUE (restaurant_id, bill_no))
--   3. public.assign_bill_no()   (SECURITY DEFINER BEFORE INSERT trigger on
--                                 table_sessions; fills bill_no & bill_prefix)
--   4. public.bill_label(p_prefix text, p_no integer)
--   5. public.admin_bill_detail(p_session_id uuid)
--
-- Does NOT modify place_order or any other V1 function or view.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. bill_counters (no client role access whatsoever)
-- -----------------------------------------------------------------------------
CREATE TABLE public.bill_counters (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  last_no integer NOT NULL DEFAULT 0 CHECK (last_no >= 0)
);

ALTER TABLE public.bill_counters ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.bill_counters FROM PUBLIC, anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.bill_counters TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Add bill_no and bill_prefix to table_sessions, backfill, lock down
-- -----------------------------------------------------------------------------
ALTER TABLE public.table_sessions
  ADD COLUMN bill_no integer,
  ADD COLUMN bill_prefix text;

WITH numbered AS (
  SELECT
    ts.id,
    row_number() OVER (
      PARTITION BY ts.restaurant_id
      ORDER BY ts.opened_at ASC, ts.id ASC
    )::integer AS seq_no,
    COALESCE(rp.bill_prefix, 'SD') AS prefix
  FROM public.table_sessions ts
  LEFT JOIN public.restaurant_profile rp
    ON rp.restaurant_id = ts.restaurant_id
)
UPDATE public.table_sessions ts
SET
  bill_no = n.seq_no,
  bill_prefix = n.prefix
FROM numbered n
WHERE ts.id = n.id;

INSERT INTO public.bill_counters (restaurant_id, last_no)
SELECT
  ts.restaurant_id,
  MAX(ts.bill_no)::integer AS last_no
FROM public.table_sessions ts
GROUP BY ts.restaurant_id
ON CONFLICT (restaurant_id) DO UPDATE
SET last_no = GREATEST(bill_counters.last_no, EXCLUDED.last_no);

ALTER TABLE public.table_sessions
  ALTER COLUMN bill_no SET NOT NULL,
  ALTER COLUMN bill_prefix SET NOT NULL;

ALTER TABLE public.table_sessions
  ADD CONSTRAINT uq_table_sessions_restaurant_bill_no
  UNIQUE (restaurant_id, bill_no);

-- -----------------------------------------------------------------------------
-- 3. Trigger function assign_bill_no()
-- Atomically assigns the next per-restaurant sequential bill_no and snapshots
-- the current restaurant_profile.bill_prefix ('SD' if missing).
--
-- Lock order analysis (no deadlock):
--   Inside place_order (002_functions_views.sql):
--     1. restaurant_tables row   (FOR UPDATE OF rt)
--     2. restaurant_settings row (FOR UPDATE)
--     3. INSERT table_sessions -> fires assign_bill_no() -> bill_counters row
--   assign_bill_no() locks only the single bill_counters row for NEW.restaurant_id
--   and reads restaurant_profile without locking it (MVCC read). It never locks
--   restaurant_settings or restaurant_tables, so there is no lock cycle.
--   Direct INSERTs into table_sessions (e.g. test scripts) lock only bill_counters.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assign_bill_no()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_next_no integer;
  v_prefix text;
BEGIN
  INSERT INTO public.bill_counters (restaurant_id, last_no)
  VALUES (NEW.restaurant_id, 1)
  ON CONFLICT (restaurant_id) DO UPDATE
    SET last_no = bill_counters.last_no + 1
  RETURNING last_no INTO v_next_no;

  SELECT COALESCE(rp.bill_prefix, 'SD')
    INTO v_prefix
  FROM public.restaurant_profile rp
  WHERE rp.restaurant_id = NEW.restaurant_id;

  NEW.bill_no := v_next_no;
  NEW.bill_prefix := COALESCE(v_prefix, 'SD');

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.assign_bill_no() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_table_sessions_assign_bill_no
  BEFORE INSERT ON public.table_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_bill_no();

-- -----------------------------------------------------------------------------
-- 4. bill_label(p_prefix text, p_no integer) -> text (e.g. 'SD-000123')
-- Must match TypeScript formatBillLabel() in src/lib/bill/format.ts exactly.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bill_label(p_prefix text, p_no integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_prefix || '-' || lpad(p_no::text, 6, '0');
$$;

REVOKE EXECUTE ON FUNCTION public.bill_label(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bill_label(text, integer) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. admin_bill_detail(p_session_id uuid) -> jsonb
-- Returns full bill details, merged counted-order lines, all orders (for M15
-- History drawer), authoritative totals matching session_summary, and payments.
-- Never includes customer_name or customer_phone.
-- Error codes: NOT_FOUND, FORBIDDEN.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_bill_detail(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session public.table_sessions%ROWTYPE;
  v_table_label text;

  v_restaurant_name text;
  v_restaurant_address text;
  v_restaurant_phone text;
  v_restaurant_logo_url text;

  v_gstin text;
  v_fssai text;
  v_bill_footer text;
  v_tax_label text;
  v_show_gst_split boolean;

  v_tax_enabled boolean;
  v_tax_percent numeric;
  v_prices_include_tax boolean;

  v_subtotal_paise integer := 0;
  v_service_paise integer := 0;
  v_tax_paise integer := 0;
  v_bill_paise integer := 0;
  v_paid_paise integer := 0;
  v_cash_paise integer := 0;
  v_upi_paise integer := 0;
  v_balance_paise integer := 0;
  v_payment_status text;

  v_lines jsonb := '[]'::jsonb;
  v_orders jsonb := '[]'::jsonb;
  v_payments jsonb := '[]'::jsonb;
BEGIN
  SELECT *
    INTO v_session
  FROM public.table_sessions ts
  WHERE ts.id = p_session_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF NOT public.is_member(v_session.restaurant_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT rt.label
    INTO v_table_label
  FROM public.restaurant_tables rt
  WHERE rt.id = v_session.table_id;

  SELECT r.name, r.address, r.phone, r.logo_url
    INTO v_restaurant_name, v_restaurant_address, v_restaurant_phone, v_restaurant_logo_url
  FROM public.restaurants r
  WHERE r.id = v_session.restaurant_id;

  SELECT
    rp.gstin,
    rp.fssai,
    rp.bill_footer,
    COALESCE(rp.tax_label, 'Tax'),
    COALESCE(rp.show_gst_split, false)
    INTO v_gstin, v_fssai, v_bill_footer, v_tax_label, v_show_gst_split
  FROM public.restaurant_profile rp
  WHERE rp.restaurant_id = v_session.restaurant_id;

  v_tax_label := COALESCE(v_tax_label, 'Tax');
  v_show_gst_split := COALESCE(v_show_gst_split, false);

  SELECT
    COALESCE(rs.tax_enabled, false),
    COALESCE(rs.tax_percent, 0),
    COALESCE(rs.prices_include_tax, false)
    INTO v_tax_enabled, v_tax_percent, v_prices_include_tax
  FROM public.restaurant_settings rs
  WHERE rs.restaurant_id = v_session.restaurant_id;

  v_tax_enabled := COALESCE(v_tax_enabled, false);
  v_tax_percent := COALESCE(v_tax_percent, 0);
  v_prices_include_tax := COALESCE(v_prices_include_tax, false);

  -- Totals from counted orders (same filter as session_summary).
  SELECT
    COALESCE(SUM(o.subtotal_paise), 0)::integer,
    COALESCE(SUM(o.service_paise), 0)::integer,
    COALESCE(SUM(o.tax_paise), 0)::integer,
    COALESCE(SUM(o.total_paise), 0)::integer
    INTO v_subtotal_paise, v_service_paise, v_tax_paise, v_bill_paise
  FROM public.orders o
  WHERE o.session_id = v_session.id
    AND o.status NOT IN ('cancelled', 'pending_approval');

  -- Confirmed payment totals split by method group.
  SELECT
    COALESCE(SUM(p.amount_paise) FILTER (WHERE p.status = 'confirmed'), 0)::integer,
    COALESCE(SUM(p.amount_paise) FILTER (WHERE p.status = 'confirmed' AND p.method = 'cash'), 0)::integer,
    COALESCE(SUM(p.amount_paise) FILTER (WHERE p.status = 'confirmed' AND p.method IN ('upi_counter', 'upi_online')), 0)::integer
    INTO v_paid_paise, v_cash_paise, v_upi_paise
  FROM public.payments p
  WHERE p.session_id = v_session.id;

  v_balance_paise := GREATEST(v_bill_paise - v_paid_paise, 0);

  v_payment_status := CASE
    WHEN v_bill_paise = 0 THEN 'no_charge'
    WHEN v_paid_paise = 0 THEN 'unpaid'
    WHEN v_paid_paise >= v_bill_paise THEN 'paid'
    ELSE 'part_paid'
  END;

  -- Merged item lines over counted orders only.
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'name', g.name_snapshot,
        'unit_price_paise', g.unit_price_paise,
        'quantity', g.quantity,
        'amount_paise', g.amount_paise
      )
      ORDER BY g.first_order_at ASC, g.name_snapshot ASC, g.unit_price_paise ASC
    ),
    '[]'::jsonb
  )
    INTO v_lines
  FROM (
    SELECT
      oi.name_snapshot,
      oi.unit_price_paise,
      SUM(oi.quantity)::integer AS quantity,
      (SUM(oi.quantity)::bigint * oi.unit_price_paise::bigint)::integer AS amount_paise,
      MIN(o.created_at) AS first_order_at
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE o.session_id = v_session.id
      AND o.status NOT IN ('cancelled', 'pending_approval')
    GROUP BY oi.name_snapshot, oi.unit_price_paise
  ) g;

  -- All orders (any status) ordered by order_no for History drawer.
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'order_no', o.order_no,
        'status', o.status,
        'created_at', o.created_at,
        'note', o.note,
        'total_paise', o.total_paise,
        'items', COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object(
              'name', oi.name_snapshot,
              'quantity', oi.quantity,
              'unit_price_paise', oi.unit_price_paise,
              'note', oi.note
            )
            ORDER BY oi.created_at ASC, oi.id ASC
          )
          FROM public.order_items oi
          WHERE oi.order_id = o.id
        ), '[]'::jsonb)
      )
      ORDER BY o.order_no ASC
    ),
    '[]'::jsonb
  )
    INTO v_orders
  FROM public.orders o
  WHERE o.session_id = v_session.id;

  -- All payments oldest first.
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'method', p.method,
        'status', p.status,
        'amount_paise', p.amount_paise,
        'confirmed_at', p.confirmed_at,
        'created_at', p.created_at
      )
      ORDER BY p.created_at ASC, p.id ASC
    ),
    '[]'::jsonb
  )
    INTO v_payments
  FROM public.payments p
  WHERE p.session_id = v_session.id;

  RETURN jsonb_build_object(
    'bill', jsonb_build_object(
      'session_id', v_session.id,
      'label', public.bill_label(v_session.bill_prefix, v_session.bill_no),
      'status', v_session.status,
      'opened_at', v_session.opened_at,
      'closed_at', v_session.closed_at,
      'table_label', COALESCE(v_table_label, '')
    ),
    'restaurant', jsonb_build_object(
      'name', COALESCE(v_restaurant_name, ''),
      'address', v_restaurant_address,
      'phone', v_restaurant_phone,
      'logo_url', v_restaurant_logo_url,
      'gstin', v_gstin,
      'fssai', v_fssai,
      'bill_footer', v_bill_footer,
      'tax_label', v_tax_label,
      'show_gst_split', v_show_gst_split,
      'tax_enabled', v_tax_enabled,
      'tax_percent', v_tax_percent,
      'prices_include_tax', v_prices_include_tax
    ),
    'lines', v_lines,
    'orders', v_orders,
    'totals', jsonb_build_object(
      'subtotal_paise', v_subtotal_paise,
      'service_paise', v_service_paise,
      'tax_paise', v_tax_paise,
      'bill_paise', v_bill_paise,
      'paid_paise', v_paid_paise,
      'cash_paise', v_cash_paise,
      'upi_paise', v_upi_paise,
      'balance_paise', v_balance_paise,
      'payment_status', v_payment_status
    ),
    'payments', v_payments
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_bill_detail(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_bill_detail(uuid) TO authenticated;
