-- =============================================================================
-- ScanDhaba Migration 012: History (V2 / M15)
-- Run order: 12 (after 001-005 and 007-011).
-- IMPORTANT: Run ONCE in the Supabase SQL Editor. Never re-run on a live
--            database after edits. Does NOT modify any V1 or M14 object.
-- Role: postgres (Supabase SQL Editor)
--
-- Creates:
--   Indexes:
--     - idx_table_sessions_restaurant_opened_at
--     - idx_orders_restaurant_created_at
--   Internal helpers (revoked from PUBLIC, anon, authenticated):
--     - public.history_window(p_restaurant_id, p_from, p_to)
--     - public.history_sessions(p_restaurant_id, p_from, p_to, p_status, p_payment, p_method, p_table_id)
--   Public RPCs (SECURITY DEFINER, is_member first, granted to authenticated only):
--     - public.admin_history_bills(...)
--     - public.admin_history_bills_totals(...)
--     - public.admin_history_orders(...)
--     - public.admin_history_orders_totals(...)
--     - public.admin_daily_summary(...)
--
-- Never returns customer_name or customer_phone from any function.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Indexes for fast business-day window scans
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_table_sessions_restaurant_opened_at
  ON public.table_sessions (restaurant_id, opened_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_restaurant_created_at
  ON public.orders (restaurant_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 2. Internal helper: history_window
-- Computes [win_start, win_end) in UTC from business dates in Asia/Kolkata
-- using restaurant_profile.business_day_start (default 00:00).
-- Error codes: INVALID_RANGE, RANGE_TOO_LARGE
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.history_window(
  p_restaurant_id uuid,
  p_from date,
  p_to date
)
RETURNS TABLE (
  win_start timestamptz,
  win_end timestamptz,
  business_day_start time
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_bds time;
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_from > p_to THEN
    RAISE EXCEPTION 'INVALID_RANGE';
  END IF;

  -- Inclusive day count > 366 means (p_to - p_from) >= 366.
  IF (p_to - p_from) >= 366 THEN
    RAISE EXCEPTION 'RANGE_TOO_LARGE';
  END IF;

  SELECT COALESCE(rp.business_day_start, time '00:00')
    INTO v_bds
  FROM public.restaurant_profile rp
  WHERE rp.restaurant_id = p_restaurant_id;

  v_bds := COALESCE(v_bds, time '00:00');

  RETURN QUERY
  SELECT
    ((p_from + v_bds) AT TIME ZONE 'Asia/Kolkata') AS win_start,
    (((p_to + 1) + v_bds) AT TIME ZONE 'Asia/Kolkata') AS win_end,
    v_bds AS business_day_start;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.history_window(uuid, date, date) FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Internal helper: history_sessions
-- One row per session inside the business-day window, with aggregates computed
-- strictly over sessions inside that window. Shared by list, totals & daily.
-- Error codes: INVALID_RANGE, RANGE_TOO_LARGE, INVALID_FILTER
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.history_sessions(
  p_restaurant_id uuid,
  p_from date,
  p_to date,
  p_status text DEFAULT 'all',
  p_payment text DEFAULT 'all',
  p_method text DEFAULT 'all',
  p_table_id uuid DEFAULT NULL
)
RETURNS TABLE (
  session_id uuid,
  bill_label text,
  business_date date,
  opened_at timestamptz,
  closed_at timestamptz,
  status text,
  table_label text,
  orders_count integer,
  order_numbers integer[],
  items_count integer,
  subtotal_paise integer,
  service_paise integer,
  tax_paise integer,
  bill_paise integer,
  paid_paise integer,
  cash_paise integer,
  upi_paise integer,
  balance_paise integer,
  payment_status text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_win_start timestamptz;
  v_win_end timestamptz;
  v_bds time;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('all', 'open', 'closed') THEN
    RAISE EXCEPTION 'INVALID_FILTER';
  END IF;

  IF p_payment IS NULL OR p_payment NOT IN ('all', 'paid', 'unpaid') THEN
    RAISE EXCEPTION 'INVALID_FILTER';
  END IF;

  IF p_method IS NULL OR p_method NOT IN ('all', 'cash', 'upi') THEN
    RAISE EXCEPTION 'INVALID_FILTER';
  END IF;

  IF p_table_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.restaurant_tables rt
      WHERE rt.id = p_table_id
        AND rt.restaurant_id = p_restaurant_id
    ) THEN
      RAISE EXCEPTION 'INVALID_FILTER';
    END IF;
  END IF;

  SELECT hw.win_start, hw.win_end, hw.business_day_start
    INTO v_win_start, v_win_end, v_bds
  FROM public.history_window(p_restaurant_id, p_from, p_to) hw;

  RETURN QUERY
  WITH windowed_sessions AS (
    SELECT
      ts.id,
      ts.table_id,
      ts.bill_prefix,
      ts.bill_no,
      ts.opened_at,
      ts.closed_at,
      ts.status
    FROM public.table_sessions ts
    WHERE ts.restaurant_id = p_restaurant_id
      AND ts.opened_at >= v_win_start
      AND ts.opened_at < v_win_end
      AND (p_status = 'all' OR ts.status = p_status)
      AND (p_table_id IS NULL OR ts.table_id = p_table_id)
  ),
  counted_orders AS (
    SELECT
      o.id AS order_id,
      o.session_id,
      o.order_no,
      o.subtotal_paise,
      o.service_paise,
      o.tax_paise,
      o.total_paise
    FROM public.orders o
    JOIN windowed_sessions ws
      ON ws.id = o.session_id
    WHERE o.status NOT IN ('cancelled', 'pending_approval')
  ),
  order_agg AS (
    SELECT
      co.session_id,
      COUNT(*)::integer AS orders_count,
      COALESCE(ARRAY_AGG(co.order_no ORDER BY co.order_no ASC), '{}'::integer[]) AS order_numbers,
      COALESCE(SUM(co.subtotal_paise), 0)::integer AS subtotal_paise,
      COALESCE(SUM(co.service_paise), 0)::integer AS service_paise,
      COALESCE(SUM(co.tax_paise), 0)::integer AS tax_paise,
      COALESCE(SUM(co.total_paise), 0)::integer AS bill_paise
    FROM counted_orders co
    GROUP BY co.session_id
  ),
  item_agg AS (
    SELECT
      co.session_id,
      COALESCE(SUM(oi.quantity), 0)::integer AS items_count
    FROM counted_orders co
    JOIN public.order_items oi
      ON oi.order_id = co.order_id
    GROUP BY co.session_id
  ),
  payment_agg AS (
    SELECT
      p.session_id,
      COALESCE(SUM(p.amount_paise), 0)::integer AS paid_paise,
      COALESCE(SUM(p.amount_paise) FILTER (WHERE p.method = 'cash'), 0)::integer AS cash_paise,
      COALESCE(SUM(p.amount_paise) FILTER (WHERE p.method IN ('upi_counter', 'upi_online')), 0)::integer AS upi_paise,
      BOOL_OR(p.method = 'cash') AS has_cash,
      BOOL_OR(p.method IN ('upi_counter', 'upi_online')) AS has_upi
    FROM public.payments p
    JOIN windowed_sessions ws
      ON ws.id = p.session_id
    WHERE p.status = 'confirmed'
    GROUP BY p.session_id
  ),
  assembled AS (
    SELECT
      ws.id AS session_id,
      public.bill_label(ws.bill_prefix, ws.bill_no) AS bill_label,
      ((ws.opened_at AT TIME ZONE 'Asia/Kolkata') - v_bds::interval)::date AS business_date,
      ws.opened_at,
      ws.closed_at,
      ws.status,
      COALESCE(rt.label, 'Table') AS table_label,
      COALESCE(oa.orders_count, 0)::integer AS orders_count,
      COALESCE(oa.order_numbers, '{}'::integer[]) AS order_numbers,
      COALESCE(ia.items_count, 0)::integer AS items_count,
      COALESCE(oa.subtotal_paise, 0)::integer AS subtotal_paise,
      COALESCE(oa.service_paise, 0)::integer AS service_paise,
      COALESCE(oa.tax_paise, 0)::integer AS tax_paise,
      COALESCE(oa.bill_paise, 0)::integer AS bill_paise,
      COALESCE(pa.paid_paise, 0)::integer AS paid_paise,
      COALESCE(pa.cash_paise, 0)::integer AS cash_paise,
      COALESCE(pa.upi_paise, 0)::integer AS upi_paise,
      GREATEST(COALESCE(oa.bill_paise, 0) - COALESCE(pa.paid_paise, 0), 0)::integer AS balance_paise,
      CASE
        WHEN COALESCE(oa.bill_paise, 0) = 0 THEN 'no_charge'
        WHEN COALESCE(pa.paid_paise, 0) = 0 THEN 'unpaid'
        WHEN COALESCE(pa.paid_paise, 0) >= COALESCE(oa.bill_paise, 0) THEN 'paid'
        ELSE 'part_paid'
      END AS payment_status,
      COALESCE(pa.has_cash, false) AS has_cash,
      COALESCE(pa.has_upi, false) AS has_upi
    FROM windowed_sessions ws
    JOIN public.restaurant_tables rt
      ON rt.id = ws.table_id
    LEFT JOIN order_agg oa
      ON oa.session_id = ws.id
    LEFT JOIN item_agg ia
      ON ia.session_id = ws.id
    LEFT JOIN payment_agg pa
      ON pa.session_id = ws.id
  )
  SELECT
    a.session_id,
    a.bill_label,
    a.business_date,
    a.opened_at,
    a.closed_at,
    a.status,
    a.table_label,
    a.orders_count,
    a.order_numbers,
    a.items_count,
    a.subtotal_paise,
    a.service_paise,
    a.tax_paise,
    a.bill_paise,
    a.paid_paise,
    a.cash_paise,
    a.upi_paise,
    a.balance_paise,
    a.payment_status
  FROM assembled a
  WHERE (
      p_payment = 'all'
      OR (p_payment = 'paid' AND a.payment_status = 'paid')
      OR (p_payment = 'unpaid' AND a.balance_paise > 0)
    )
    AND (
      p_method = 'all'
      OR (p_method = 'cash' AND a.has_cash)
      OR (p_method = 'upi' AND a.has_upi)
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.history_sessions(uuid, date, date, text, text, text, uuid) FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. Public RPC: admin_history_bills
-- Paginated bill list for the Bills tab (and M16 CSV export when p_include_items=true).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_history_bills(
  p_restaurant_id uuid,
  p_from date,
  p_to date,
  p_status text DEFAULT 'all',
  p_payment text DEFAULT 'all',
  p_method text DEFAULT 'all',
  p_table_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 25,
  p_offset integer DEFAULT 0,
  p_include_items boolean DEFAULT false,
  p_sort text DEFAULT 'desc'
)
RETURNS TABLE (
  session_id uuid,
  bill_label text,
  business_date date,
  opened_at timestamptz,
  closed_at timestamptz,
  status text,
  table_label text,
  orders_count integer,
  order_numbers integer[],
  items_count integer,
  items_summary text,
  subtotal_paise integer,
  service_paise integer,
  tax_paise integer,
  bill_paise integer,
  paid_paise integer,
  cash_paise integer,
  upi_paise integer,
  balance_paise integer,
  payment_status text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 100 THEN
    RAISE EXCEPTION 'INVALID_FILTER';
  END IF;

  IF p_offset IS NULL OR p_offset < 0 THEN
    RAISE EXCEPTION 'INVALID_FILTER';
  END IF;

  IF p_sort IS NULL OR p_sort NOT IN ('asc', 'desc') THEN
    RAISE EXCEPTION 'INVALID_FILTER';
  END IF;

  RETURN QUERY
  WITH page_rows AS (
    SELECT hs.*
    FROM public.history_sessions(
      p_restaurant_id,
      p_from,
      p_to,
      p_status,
      p_payment,
      p_method,
      p_table_id
    ) hs
    ORDER BY
      CASE WHEN p_sort = 'asc' THEN hs.opened_at END ASC,
      CASE WHEN p_sort = 'asc' THEN hs.session_id END ASC,
      CASE WHEN p_sort = 'desc' THEN hs.opened_at END DESC,
      CASE WHEN p_sort = 'desc' THEN hs.session_id END DESC
    LIMIT p_limit
    OFFSET p_offset
  ),
  item_lines AS (
    SELECT
      o.session_id,
      oi.name_snapshot,
      SUM(oi.quantity)::integer AS qty,
      MIN(o.created_at) AS first_order_at,
      MIN(oi.created_at) AS first_item_at,
      MIN(oi.id::text) AS first_item_id
    FROM page_rows pr
    JOIN public.orders o
      ON o.session_id = pr.session_id
     AND o.status NOT IN ('cancelled', 'pending_approval')
    JOIN public.order_items oi
      ON oi.order_id = o.id
    WHERE COALESCE(p_include_items, false)
    GROUP BY o.session_id, oi.name_snapshot
  ),
  item_summaries AS (
    SELECT
      il.session_id,
      LEFT(
        STRING_AGG(
          il.qty::text || 'x ' || il.name_snapshot,
          '; '
          ORDER BY il.first_order_at ASC, il.first_item_at ASC, il.first_item_id ASC
        ),
        500
      ) AS items_summary
    FROM item_lines il
    GROUP BY il.session_id
  )
  SELECT
    pr.session_id,
    pr.bill_label,
    pr.business_date,
    pr.opened_at,
    pr.closed_at,
    pr.status,
    pr.table_label,
    pr.orders_count,
    pr.order_numbers,
    pr.items_count,
    CASE
      WHEN COALESCE(p_include_items, false) THEN COALESCE(ism.items_summary, '')
      ELSE NULL
    END AS items_summary,
    pr.subtotal_paise,
    pr.service_paise,
    pr.tax_paise,
    pr.bill_paise,
    pr.paid_paise,
    pr.cash_paise,
    pr.upi_paise,
    pr.balance_paise,
    pr.payment_status
  FROM page_rows pr
  LEFT JOIN item_summaries ism
    ON ism.session_id = pr.session_id
  ORDER BY
    CASE WHEN p_sort = 'asc' THEN pr.opened_at END ASC,
    CASE WHEN p_sort = 'asc' THEN pr.session_id END ASC,
    CASE WHEN p_sort = 'desc' THEN pr.opened_at END DESC,
    CASE WHEN p_sort = 'desc' THEN pr.session_id END DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_history_bills(uuid, date, date, text, text, text, uuid, integer, integer, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_history_bills(uuid, date, date, text, text, text, uuid, integer, integer, boolean, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. Public RPC: admin_history_bills_totals
-- Single-row totals covering ALL matching bills using history_sessions().
-- Invariant: cash_total_paise + upi_total_paise = paid_total_paise.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_history_bills_totals(
  p_restaurant_id uuid,
  p_from date,
  p_to date,
  p_status text DEFAULT 'all',
  p_payment text DEFAULT 'all',
  p_method text DEFAULT 'all',
  p_table_id uuid DEFAULT NULL
)
RETURNS TABLE (
  bills_count bigint,
  bills_total_paise bigint,
  paid_total_paise bigint,
  cash_total_paise bigint,
  upi_total_paise bigint,
  unpaid_total_paise bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(*)::bigint AS bills_count,
    COALESCE(SUM(hs.bill_paise), 0)::bigint AS bills_total_paise,
    COALESCE(SUM(hs.paid_paise), 0)::bigint AS paid_total_paise,
    COALESCE(SUM(hs.cash_paise), 0)::bigint AS cash_total_paise,
    COALESCE(SUM(hs.upi_paise), 0)::bigint AS upi_total_paise,
    COALESCE(SUM(hs.balance_paise), 0)::bigint AS unpaid_total_paise
  FROM public.history_sessions(
    p_restaurant_id,
    p_from,
    p_to,
    p_status,
    p_payment,
    p_method,
    p_table_id
  ) hs;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_history_bills_totals(uuid, date, date, text, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_history_bills_totals(uuid, date, date, text, text, text, uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. Public RPC: admin_history_orders
-- Paginated orders list (windowed by orders.created_at), newest first.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_history_orders(
  p_restaurant_id uuid,
  p_from date,
  p_to date,
  p_status text DEFAULT 'all',
  p_table_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 25,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  order_id uuid,
  order_no integer,
  bill_label text,
  session_id uuid,
  table_label text,
  created_at timestamptz,
  status text,
  items_summary text,
  total_paise integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_win_start timestamptz;
  v_win_end timestamptz;
BEGIN
  IF NOT public.is_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('all', 'pending_approval', 'new', 'preparing', 'served', 'cancelled') THEN
    RAISE EXCEPTION 'INVALID_FILTER';
  END IF;

  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 100 THEN
    RAISE EXCEPTION 'INVALID_FILTER';
  END IF;

  IF p_offset IS NULL OR p_offset < 0 THEN
    RAISE EXCEPTION 'INVALID_FILTER';
  END IF;

  IF p_table_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.restaurant_tables rt
      WHERE rt.id = p_table_id
        AND rt.restaurant_id = p_restaurant_id
    ) THEN
      RAISE EXCEPTION 'INVALID_FILTER';
    END IF;
  END IF;

  SELECT hw.win_start, hw.win_end
    INTO v_win_start, v_win_end
  FROM public.history_window(p_restaurant_id, p_from, p_to) hw;

  RETURN QUERY
  WITH page_orders AS (
    SELECT
      o.id AS order_id,
      o.order_no,
      public.bill_label(ts.bill_prefix, ts.bill_no) AS bill_label,
      o.session_id,
      COALESCE(rt.label, 'Table') AS table_label,
      o.created_at,
      o.status,
      o.total_paise
    FROM public.orders o
    JOIN public.table_sessions ts
      ON ts.id = o.session_id
    JOIN public.restaurant_tables rt
      ON rt.id = ts.table_id
    WHERE o.restaurant_id = p_restaurant_id
      AND o.created_at >= v_win_start
      AND o.created_at < v_win_end
      AND (p_status = 'all' OR o.status = p_status)
      AND (p_table_id IS NULL OR ts.table_id = p_table_id)
    ORDER BY o.created_at DESC, o.id DESC
    LIMIT p_limit
    OFFSET p_offset
  ),
  order_item_lines AS (
    SELECT
      oi.order_id,
      oi.name_snapshot,
      SUM(oi.quantity)::integer AS qty,
      MIN(oi.created_at) AS first_item_at,
      MIN(oi.id::text) AS first_item_id
    FROM page_orders po
    JOIN public.order_items oi
      ON oi.order_id = po.order_id
    GROUP BY oi.order_id, oi.name_snapshot
  ),
  order_item_summaries AS (
    SELECT
      oil.order_id,
      LEFT(
        STRING_AGG(
          oil.qty::text || 'x ' || oil.name_snapshot,
          '; '
          ORDER BY oil.first_item_at ASC, oil.first_item_id ASC
        ),
        500
      ) AS items_summary
    FROM order_item_lines oil
    GROUP BY oil.order_id
  )
  SELECT
    po.order_id,
    po.order_no,
    po.bill_label,
    po.session_id,
    po.table_label,
    po.created_at,
    po.status,
    COALESCE(ois.items_summary, '') AS items_summary,
    po.total_paise
  FROM page_orders po
  LEFT JOIN order_item_summaries ois
    ON ois.order_id = po.order_id
  ORDER BY po.created_at DESC, po.order_id DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_history_orders(uuid, date, date, text, uuid, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_history_orders(uuid, date, date, text, uuid, integer, integer) TO authenticated;

-- -----------------------------------------------------------------------------
-- 7. Public RPC: admin_history_orders_totals
-- Single-row summary for the Orders tab matching the exact same filters.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_history_orders_totals(
  p_restaurant_id uuid,
  p_from date,
  p_to date,
  p_status text DEFAULT 'all',
  p_table_id uuid DEFAULT NULL
)
RETURNS TABLE (
  matching_count bigint,
  counted_count bigint,
  counted_total_paise bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_win_start timestamptz;
  v_win_end timestamptz;
BEGIN
  IF NOT public.is_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('all', 'pending_approval', 'new', 'preparing', 'served', 'cancelled') THEN
    RAISE EXCEPTION 'INVALID_FILTER';
  END IF;

  IF p_table_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.restaurant_tables rt
      WHERE rt.id = p_table_id
        AND rt.restaurant_id = p_restaurant_id
    ) THEN
      RAISE EXCEPTION 'INVALID_FILTER';
    END IF;
  END IF;

  SELECT hw.win_start, hw.win_end
    INTO v_win_start, v_win_end
  FROM public.history_window(p_restaurant_id, p_from, p_to) hw;

  RETURN QUERY
  SELECT
    COUNT(*)::bigint AS matching_count,
    COUNT(*) FILTER (WHERE o.status NOT IN ('cancelled', 'pending_approval'))::bigint AS counted_count,
    COALESCE(
      SUM(o.total_paise) FILTER (WHERE o.status NOT IN ('cancelled', 'pending_approval')),
      0
    )::bigint AS counted_total_paise
  FROM public.orders o
  JOIN public.table_sessions ts
    ON ts.id = o.session_id
  WHERE o.restaurant_id = p_restaurant_id
    AND o.created_at >= v_win_start
    AND o.created_at < v_win_end
    AND (p_status = 'all' OR o.status = p_status)
    AND (p_table_id IS NULL OR ts.table_id = p_table_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_history_orders_totals(uuid, date, date, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_history_orders_totals(uuid, date, date, text, uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 8. Public RPC: admin_daily_summary
-- One row per business day with at least one session in the window, ascending.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_daily_summary(
  p_restaurant_id uuid,
  p_from date,
  p_to date
)
RETURNS TABLE (
  business_date date,
  bills_count bigint,
  orders_count bigint,
  bills_total_paise bigint,
  service_paise bigint,
  tax_paise bigint,
  cash_paise bigint,
  upi_paise bigint,
  unpaid_paise bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  RETURN QUERY
  SELECT
    hs.business_date,
    COUNT(*)::bigint AS bills_count,
    COALESCE(SUM(hs.orders_count), 0)::bigint AS orders_count,
    COALESCE(SUM(hs.bill_paise), 0)::bigint AS bills_total_paise,
    COALESCE(SUM(hs.service_paise), 0)::bigint AS service_paise,
    COALESCE(SUM(hs.tax_paise), 0)::bigint AS tax_paise,
    COALESCE(SUM(hs.cash_paise), 0)::bigint AS cash_paise,
    COALESCE(SUM(hs.upi_paise), 0)::bigint AS upi_paise,
    COALESCE(SUM(hs.balance_paise), 0)::bigint AS unpaid_paise
  FROM public.history_sessions(p_restaurant_id, p_from, p_to, 'all', 'all', 'all', NULL) hs
  GROUP BY hs.business_date
  ORDER BY hs.business_date ASC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_daily_summary(uuid, date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_daily_summary(uuid, date, date) TO authenticated;
