-- =============================================================================
-- ScanDhaba Migration 007: Admin Order, Payment & Session RPC Functions
-- Run order: 7 (after 001-005; 006 is the manual admin link example)
-- Role: postgres (Supabase SQL Editor)
--
-- All four functions enforce multi-tenant membership via is_member(restaurant_id)
-- and lock rows in a consistent order (table_sessions first, then order/payment)
-- to avoid deadlocks and race conditions.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. admin_set_order_status(p_order_id, p_new_status, p_expected_updated_at)
-- Allowed transitions (TRD §7):
--   pending_approval -> new | cancelled
--   new              -> preparing | cancelled
--   preparing        -> served | cancelled
--   served, cancelled are final.
-- Errors: NOT_FOUND, FORBIDDEN, SESSION_CLOSED, STALE, INVALID_STATUS,
--         INVALID_TRANSITION
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_order_status(
  p_order_id uuid,
  p_new_status text,
  p_expected_updated_at timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session_id uuid;
  v_restaurant_id uuid;
  v_session_status text;
  v_order public.orders%ROWTYPE;
  v_allowed boolean := false;
BEGIN
  -- Locate order first to determine its restaurant and session.
  SELECT o.session_id, o.restaurant_id
    INTO v_session_id, v_restaurant_id
  FROM public.orders o
  WHERE o.id = p_order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF NOT public.is_member(v_restaurant_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  -- Lock order: session first, then order.
  SELECT ts.status
    INTO v_session_status
  FROM public.table_sessions ts
  WHERE ts.id = v_session_id
    AND ts.restaurant_id = v_restaurant_id
  FOR UPDATE;

  IF NOT FOUND OR v_session_status <> 'open' THEN
    RAISE EXCEPTION 'SESSION_CLOSED';
  END IF;

  SELECT *
    INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id
    AND o.restaurant_id = v_restaurant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF p_expected_updated_at IS NOT NULL
     AND v_order.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'STALE';
  END IF;

  IF p_new_status IS NULL
     OR p_new_status NOT IN ('pending_approval', 'new', 'preparing', 'served', 'cancelled') THEN
    RAISE EXCEPTION 'INVALID_STATUS';
  END IF;

  v_allowed := CASE
    WHEN v_order.status = 'pending_approval' AND p_new_status IN ('new', 'cancelled') THEN true
    WHEN v_order.status = 'new'              AND p_new_status IN ('preparing', 'cancelled') THEN true
    WHEN v_order.status = 'preparing'        AND p_new_status IN ('served', 'cancelled') THEN true
    ELSE false
  END;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'INVALID_TRANSITION';
  END IF;

  UPDATE public.orders
  SET status = p_new_status
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'status', v_order.status,
    'updated_at', v_order.updated_at
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. admin_record_payment(p_session_id, p_amount_paise, p_method)
-- Records a confirmed counter payment ('cash' or 'upi_counter').
-- Partial payments are allowed; overpayment above balance is rejected.
-- Errors: NOT_FOUND, FORBIDDEN, SESSION_CLOSED, INVALID_METHOD, INVALID_AMOUNT,
--         NOTHING_DUE, AMOUNT_EXCEEDS_BALANCE
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_record_payment(
  p_session_id uuid,
  p_amount_paise integer,
  p_method text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session public.table_sessions%ROWTYPE;
  v_bill_paise integer := 0;
  v_paid_before integer := 0;
  v_balance_before integer := 0;
  v_paid_after integer := 0;
  v_balance_after integer := 0;
  v_payment_status text;
  v_payment_id uuid;
BEGIN
  SELECT *
    INTO v_session
  FROM public.table_sessions ts
  WHERE ts.id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF NOT public.is_member(v_session.restaurant_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF v_session.status <> 'open' THEN
    RAISE EXCEPTION 'SESSION_CLOSED';
  END IF;

  IF p_method IS NULL OR p_method NOT IN ('cash', 'upi_counter') THEN
    RAISE EXCEPTION 'INVALID_METHOD';
  END IF;

  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT';
  END IF;

  SELECT COALESCE(SUM(o.total_paise), 0)::integer
    INTO v_bill_paise
  FROM public.orders o
  WHERE o.session_id = v_session.id
    AND o.status NOT IN ('cancelled', 'pending_approval');

  SELECT COALESCE(SUM(p.amount_paise), 0)::integer
    INTO v_paid_before
  FROM public.payments p
  WHERE p.session_id = v_session.id
    AND p.status = 'confirmed';

  v_balance_before := GREATEST(v_bill_paise - v_paid_before, 0);

  IF v_balance_before <= 0 THEN
    RAISE EXCEPTION 'NOTHING_DUE';
  END IF;

  IF p_amount_paise > v_balance_before THEN
    RAISE EXCEPTION 'AMOUNT_EXCEEDS_BALANCE';
  END IF;

  INSERT INTO public.payments (
    restaurant_id,
    session_id,
    amount_paise,
    method,
    status,
    created_by,
    confirmed_at
  )
  VALUES (
    v_session.restaurant_id,
    v_session.id,
    p_amount_paise,
    p_method,
    'confirmed',
    auth.uid(),
    now()
  )
  RETURNING id INTO v_payment_id;

  v_paid_after := v_paid_before + p_amount_paise;
  v_balance_after := GREATEST(v_bill_paise - v_paid_after, 0);
  v_payment_status := CASE
    WHEN v_bill_paise = 0 OR v_paid_after = 0 THEN 'unpaid'
    WHEN v_paid_after >= v_bill_paise THEN 'paid'
    ELSE 'part_paid'
  END;

  RETURN jsonb_build_object(
    'payment_id', v_payment_id,
    'bill_paise', v_bill_paise,
    'paid_paise', v_paid_after,
    'balance_paise', v_balance_after,
    'payment_status', v_payment_status
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. admin_resolve_payment(p_payment_id, p_action)
-- Resolves a pending customer 'upi_online' payment claim ('confirm' | 'reject').
-- Confirm allows overpayment because money was actually received.
-- Errors: NOT_FOUND, FORBIDDEN, INVALID_ACTION, SESSION_CLOSED,
--         ALREADY_RESOLVED, INVALID_METHOD
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_resolve_payment(
  p_payment_id uuid,
  p_action text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session_id uuid;
  v_restaurant_id uuid;
  v_session_status text;
  v_payment public.payments%ROWTYPE;
  v_bill_paise integer := 0;
  v_paid_paise integer := 0;
  v_balance_paise integer := 0;
  v_payment_status text;
BEGIN
  SELECT p.session_id, p.restaurant_id
    INTO v_session_id, v_restaurant_id
  FROM public.payments p
  WHERE p.id = p_payment_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF NOT public.is_member(v_restaurant_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  -- Lock order: session first, then payment.
  SELECT ts.status
    INTO v_session_status
  FROM public.table_sessions ts
  WHERE ts.id = v_session_id
    AND ts.restaurant_id = v_restaurant_id
  FOR UPDATE;

  IF NOT FOUND OR v_session_status <> 'open' THEN
    RAISE EXCEPTION 'SESSION_CLOSED';
  END IF;

  SELECT *
    INTO v_payment
  FROM public.payments p
  WHERE p.id = p_payment_id
    AND p.restaurant_id = v_restaurant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF p_action IS NULL OR p_action NOT IN ('confirm', 'reject') THEN
    RAISE EXCEPTION 'INVALID_ACTION';
  END IF;

  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'ALREADY_RESOLVED';
  END IF;

  IF v_payment.method <> 'upi_online' THEN
    RAISE EXCEPTION 'INVALID_METHOD';
  END IF;

  IF p_action = 'confirm' THEN
    UPDATE public.payments
    SET status = 'confirmed',
        confirmed_at = now()
    WHERE id = v_payment.id
    RETURNING * INTO v_payment;
  ELSE
    UPDATE public.payments
    SET status = 'rejected'
    WHERE id = v_payment.id
    RETURNING * INTO v_payment;
  END IF;

  SELECT COALESCE(SUM(o.total_paise), 0)::integer
    INTO v_bill_paise
  FROM public.orders o
  WHERE o.session_id = v_session_id
    AND o.status NOT IN ('cancelled', 'pending_approval');

  SELECT COALESCE(SUM(p.amount_paise), 0)::integer
    INTO v_paid_paise
  FROM public.payments p
  WHERE p.session_id = v_session_id
    AND p.status = 'confirmed';

  v_balance_paise := GREATEST(v_bill_paise - v_paid_paise, 0);
  v_payment_status := CASE
    WHEN v_bill_paise = 0 OR v_paid_paise = 0 THEN 'unpaid'
    WHEN v_paid_paise >= v_bill_paise THEN 'paid'
    ELSE 'part_paid'
  END;

  RETURN jsonb_build_object(
    'payment_id', v_payment.id,
    'status', v_payment.status,
    'bill_paise', v_bill_paise,
    'paid_paise', v_paid_paise,
    'balance_paise', v_balance_paise,
    'payment_status', v_payment_status
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. admin_close_session(p_session_id, p_force, p_reason)
-- Normal close checks in order:
--   1. ORDERS_NOT_SERVED (any order in pending_approval, new, preparing)
--   2. PENDING_PAYMENT   (any payment in pending)
--   3. NOT_PAID          (balance > 0)
-- Force close rejects pending payments and stores closed_reason = 'forced'
-- (or 'forced: <trimmed reason max 120 chars>'). Never deletes orders/payments.
-- Errors: NOT_FOUND, FORBIDDEN, ALREADY_CLOSED, ORDERS_NOT_SERVED,
--         PENDING_PAYMENT, NOT_PAID
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_close_session(
  p_session_id uuid,
  p_force boolean DEFAULT false,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session public.table_sessions%ROWTYPE;
  v_has_unserved boolean := false;
  v_has_pending_payment boolean := false;
  v_bill_paise integer := 0;
  v_paid_paise integer := 0;
  v_balance_paise integer := 0;
  v_clean_reason text;
  v_closed_reason text;
BEGIN
  SELECT *
    INTO v_session
  FROM public.table_sessions ts
  WHERE ts.id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  IF NOT public.is_member(v_session.restaurant_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF v_session.status <> 'open' THEN
    RAISE EXCEPTION 'ALREADY_CLOSED';
  END IF;

  IF NOT COALESCE(p_force, false) THEN
    -- 1. Check unserved orders
    SELECT EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.session_id = v_session.id
        AND o.status IN ('pending_approval', 'new', 'preparing')
    ) INTO v_has_unserved;

    IF v_has_unserved THEN
      RAISE EXCEPTION 'ORDERS_NOT_SERVED';
    END IF;

    -- 2. Check pending payments
    SELECT EXISTS (
      SELECT 1
      FROM public.payments p
      WHERE p.session_id = v_session.id
        AND p.status = 'pending'
    ) INTO v_has_pending_payment;

    IF v_has_pending_payment THEN
      RAISE EXCEPTION 'PENDING_PAYMENT';
    END IF;

    -- 3. Check balance
    SELECT COALESCE(SUM(o.total_paise), 0)::integer
      INTO v_bill_paise
    FROM public.orders o
    WHERE o.session_id = v_session.id
      AND o.status NOT IN ('cancelled', 'pending_approval');

    SELECT COALESCE(SUM(p.amount_paise), 0)::integer
      INTO v_paid_paise
    FROM public.payments p
    WHERE p.session_id = v_session.id
      AND p.status = 'confirmed';

    v_balance_paise := GREATEST(v_bill_paise - v_paid_paise, 0);

    IF v_balance_paise > 0 THEN
      RAISE EXCEPTION 'NOT_PAID';
    END IF;

    v_closed_reason := 'normal';
  ELSE
    UPDATE public.payments
    SET status = 'rejected'
    WHERE session_id = v_session.id
      AND status = 'pending';

    v_clean_reason := NULLIF(left(btrim(COALESCE(p_reason, '')), 120), '');
    v_closed_reason := CASE
      WHEN v_clean_reason IS NOT NULL THEN 'forced: ' || v_clean_reason
      ELSE 'forced'
    END;
  END IF;

  UPDATE public.table_sessions
  SET status = 'closed',
      closed_at = now(),
      closed_reason = v_closed_reason
  WHERE id = v_session.id
  RETURNING * INTO v_session;

  RETURN jsonb_build_object(
    'session_id', v_session.id,
    'status', v_session.status,
    'closed_reason', v_session.closed_reason,
    'closed_at', v_session.closed_at
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- Permissions: revoke from PUBLIC/anon, grant to authenticated & service_role
-- -----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.admin_set_order_status(uuid, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_order_status(uuid, text, timestamptz) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.admin_record_payment(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_record_payment(uuid, integer, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.admin_resolve_payment(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_resolve_payment(uuid, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.admin_close_session(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_close_session(uuid, boolean, text) TO authenticated, service_role;
