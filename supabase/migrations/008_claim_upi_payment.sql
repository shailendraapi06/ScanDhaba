-- =============================================================================
-- ScanDhaba Migration 008: Customer UPI Payment Claim Function
-- Run order: 8 (after 001-005 and 007; 006 is the manual admin link example)
-- Role: postgres (Supabase SQL Editor)
--
-- Executable ONLY by service_role (called from POST /api/public/payments/upi-claim).
-- Never returns payment_id, session_id, or any internal ID.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.claim_upi_payment(
  p_slug text,
  p_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_restaurant_id uuid;
  v_table_id uuid;
  v_session_id uuid;
  v_settings public.restaurant_settings%ROWTYPE;
  v_balance_paise integer := 0;
  v_existing_pending_amount integer;
  v_rejected_count integer := 0;
BEGIN
  -- (a) Validate active restaurant and active table token.
  SELECT rt.id, rt.restaurant_id
    INTO v_table_id, v_restaurant_id
  FROM public.restaurant_tables rt
  JOIN public.restaurants r ON r.id = rt.restaurant_id
  WHERE r.slug = p_slug
    AND r.is_active = true
    AND rt.qr_token = p_token
    AND rt.is_active = true;

  IF v_table_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_TABLE';
  END IF;

  -- (b) Find and lock the table's open session.
  SELECT ts.id
    INTO v_session_id
  FROM public.table_sessions ts
  WHERE ts.restaurant_id = v_restaurant_id
    AND ts.table_id = v_table_id
    AND ts.status = 'open'
  FOR UPDATE;

  IF v_session_id IS NULL THEN
    RAISE EXCEPTION 'NO_OPEN_SESSION';
  END IF;

  -- (c) Check restaurant payment settings.
  SELECT *
    INTO v_settings
  FROM public.restaurant_settings
  WHERE restaurant_id = v_restaurant_id;

  IF NOT FOUND
     OR v_settings.online_payment_enabled = false
     OR btrim(COALESCE(v_settings.upi_id, '')) = '' THEN
    RAISE EXCEPTION 'ONLINE_PAYMENT_DISABLED';
  END IF;

  -- (d) Read authoritative balance from session_summary view.
  SELECT COALESCE(ss.balance_paise, 0)::integer
    INTO v_balance_paise
  FROM public.session_summary ss
  WHERE ss.session_id = v_session_id;

  IF v_balance_paise <= 0 THEN
    RAISE EXCEPTION 'NOTHING_DUE';
  END IF;

  -- (e) Reuse an existing pending upi_online claim instead of duplicating.
  SELECT p.amount_paise
    INTO v_existing_pending_amount
  FROM public.payments p
  WHERE p.session_id = v_session_id
    AND p.method = 'upi_online'
    AND p.status = 'pending'
  ORDER BY p.created_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'already_pending', true,
      'amount_paise', v_existing_pending_amount
    );
  END IF;

  -- (f) Guard against spam: max 5 rejected upi_online claims per session.
  SELECT COUNT(*)::integer
    INTO v_rejected_count
  FROM public.payments p
  WHERE p.session_id = v_session_id
    AND p.method = 'upi_online'
    AND p.status = 'rejected';

  IF v_rejected_count >= 5 THEN
    RAISE EXCEPTION 'TOO_MANY_CLAIMS';
  END IF;

  -- (g) Insert new pending payment claim for the full current balance.
  INSERT INTO public.payments (
    restaurant_id,
    session_id,
    amount_paise,
    method,
    status,
    created_by
  )
  VALUES (
    v_restaurant_id,
    v_session_id,
    v_balance_paise,
    'upi_online',
    'pending',
    NULL
  );

  RETURN jsonb_build_object(
    'already_pending', false,
    'amount_paise', v_balance_paise
  );
END;
$$;

-- Restrict execution strictly to service_role.
REVOKE EXECUTE ON FUNCTION public.claim_upi_payment(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_upi_payment(text, text) TO service_role;
