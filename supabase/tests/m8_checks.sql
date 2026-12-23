-- =============================================================================
-- ScanDhaba M8 Verification Checks
-- Runs inside BEGIN ... ROLLBACK so NO test data is left behind.
-- Paste into Supabase SQL Editor AFTER running migrations 001 through 007
-- (and linking an admin user to demo-dhaba via 006_link_admin_user.sql.example).
-- Inspect the "Messages" / "Results" output for PASS / FAIL lines.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_pass integer := 0;
  v_fail integer := 0;

  v_demo_id uuid;
  v_admin_user_id uuid;
  v_non_member_id uuid := '00000000-0000-4000-8000-000000000001';

  v_table1_id uuid;
  v_table1_token text;
  v_naan_id uuid;

  v_res jsonb;
  v_order_id uuid;
  v_session_id uuid;
  v_total_paise integer;
  v_updated_at timestamptz;
  v_stale_ts timestamptz;

  v_pending_pay_id uuid;
  v_force_res jsonb;
  v_force_session_id uuid;
  v_force_order_id uuid;
  v_force_pay_id uuid;
  v_force_pay_status text;
BEGIN
  -- Lookup seed data IDs & an admin member for demo-dhaba
  SELECT id INTO v_demo_id FROM public.restaurants WHERE slug = 'demo-dhaba';
  IF v_demo_id IS NULL THEN
    RAISE EXCEPTION 'Seed data missing: demo-dhaba not found. Run 005_seed_demo.sql first.';
  END IF;

  SELECT user_id INTO v_admin_user_id
  FROM public.restaurant_members
  WHERE restaurant_id = v_demo_id
  LIMIT 1;

  IF v_admin_user_id IS NULL THEN
    RAISE EXCEPTION 'No admin user linked to demo-dhaba in restaurant_members. Run 006_link_admin_user.sql.example first.';
  END IF;

  SELECT id, qr_token INTO v_table1_id, v_table1_token
  FROM public.restaurant_tables
  WHERE restaurant_id = v_demo_id AND label = 'Table 1';

  SELECT id INTO v_naan_id
  FROM public.menu_items
  WHERE restaurant_id = v_demo_id AND is_available = true AND is_archived = false
  LIMIT 1;

  IF v_table1_id IS NULL OR v_naan_id IS NULL THEN
    RAISE EXCEPTION 'Table 1 or available menu item missing for demo-dhaba.';
  END IF;

  -- Isolate Table 1 inside this rolled-back transaction if already open.
  UPDATE public.table_sessions
  SET status = 'closed', closed_at = now(), closed_reason = 'test_setup'
  WHERE table_id = v_table1_id AND status = 'open';

  -- Ensure accept_orders is on and require_approval is off for deterministic test 1.
  UPDATE public.restaurant_settings
  SET accept_orders = true, require_approval = false
  WHERE restaurant_id = v_demo_id;

  -- 1. Place order as postgres (service_role equivalent)
  v_res := public.place_order(
    'demo-dhaba',
    v_table1_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_naan_id, 'quantity', 2))
  );

  v_session_id := (v_res->>'session_id')::uuid;
  v_order_id := (v_res->>'order_id')::uuid;
  v_total_paise := (v_res->>'total_paise')::integer;

  SELECT updated_at INTO v_updated_at FROM public.orders WHERE id = v_order_id;
  v_stale_ts := v_updated_at - interval '10 seconds';

  -- 2. Impersonate demo-dhaba admin
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_user_id, 'role', 'authenticated')::text,
    true
  );
  SET LOCAL ROLE authenticated;

  -- Check 1: Invalid jump new -> served fails INVALID_TRANSITION
  BEGIN
    PERFORM public.admin_set_order_status(v_order_id, 'served', v_updated_at);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [1] new -> served did not raise INVALID_TRANSITION';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'INVALID_TRANSITION' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [1] new -> served raised INVALID_TRANSITION';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [1] Got %', SQLERRM;
    END IF;
  END;

  -- Check 2: Stale timestamp fails STALE
  BEGIN
    PERFORM public.admin_set_order_status(v_order_id, 'preparing', v_stale_ts);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [2] Stale timestamp did not raise STALE';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'STALE' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [2] Stale timestamp raised STALE';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [2] Got %', SQLERRM;
    END IF;
  END;

  -- Check 3: Non-member uuid fails FORBIDDEN
  RESET ROLE;
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_non_member_id, 'role', 'authenticated')::text,
    true
  );
  SET LOCAL ROLE authenticated;

  BEGIN
    PERFORM public.admin_set_order_status(v_order_id, 'preparing', NULL);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [3] Non-member did not raise FORBIDDEN';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'FORBIDDEN' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [3] Non-member raised FORBIDDEN';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [3] Got %', SQLERRM;
    END IF;
  END;

  -- Switch back to demo-dhaba admin
  RESET ROLE;
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_user_id, 'role', 'authenticated')::text,
    true
  );
  SET LOCAL ROLE authenticated;

  -- Check 4: Close fails with ORDERS_NOT_SERVED while order is still new
  BEGIN
    PERFORM public.admin_close_session(v_session_id, false, NULL);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [4] Close with new order did not raise ORDERS_NOT_SERVED';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'ORDERS_NOT_SERVED' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [4] Close raised ORDERS_NOT_SERVED';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [4] Got %', SQLERRM;
    END IF;
  END;

  -- Check 5: Valid status chain new -> preparing -> served
  BEGIN
    v_res := public.admin_set_order_status(v_order_id, 'preparing', v_updated_at);
    v_updated_at := (v_res->>'updated_at')::timestamptz;
    v_res := public.admin_set_order_status(v_order_id, 'served', v_updated_at);
    IF v_res->>'status' = 'served' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [5] Status chain new -> preparing -> served succeeded';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [5] Unexpected status result: %', v_res;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [5] Status chain failed: %', SQLERRM;
  END;

  -- Check 6: Payment above balance fails AMOUNT_EXCEEDS_BALANCE
  BEGIN
    PERFORM public.admin_record_payment(v_session_id, v_total_paise + 1, 'cash');
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [6] Overpayment did not raise AMOUNT_EXCEEDS_BALANCE';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'AMOUNT_EXCEEDS_BALANCE' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [6] Overpayment raised AMOUNT_EXCEEDS_BALANCE';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [6] Got %', SQLERRM;
    END IF;
  END;

  -- Check 7: Insert pending upi_online payment as postgres -> close fails PENDING_PAYMENT
  RESET ROLE;
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status)
  VALUES (v_demo_id, v_session_id, GREATEST(v_total_paise - 100, 1), 'upi_online', 'pending')
  RETURNING id INTO v_pending_pay_id;

  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_user_id, 'role', 'authenticated')::text,
    true
  );
  SET LOCAL ROLE authenticated;

  BEGIN
    PERFORM public.admin_close_session(v_session_id, false, NULL);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [7] Close with pending payment did not raise PENDING_PAYMENT';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'PENDING_PAYMENT' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [7] Close raised PENDING_PAYMENT';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [7] Got %', SQLERRM;
    END IF;
  END;

  -- Check 8: Resolve pending payment (confirm) -> part_paid
  BEGIN
    v_res := public.admin_resolve_payment(v_pending_pay_id, 'confirm');
    IF v_res->>'status' = 'confirmed'
       AND ((v_total_paise > 1 AND v_res->>'payment_status' = 'part_paid')
            OR (v_total_paise <= 1 AND v_res->>'payment_status' = 'paid')) THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [8] admin_resolve_payment(confirm) returned %', v_res->>'payment_status';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [8] Unexpected resolve result: %', v_res;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [8] admin_resolve_payment failed: %', SQLERRM;
  END;

  -- Check 9: Close fails with NOT_PAID when balance > 0
  IF v_total_paise > 1 THEN
    BEGIN
      PERFORM public.admin_close_session(v_session_id, false, NULL);
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [9] Close with unpaid balance did not raise NOT_PAID';
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM = 'NOT_PAID' THEN
        v_pass := v_pass + 1;
        RAISE NOTICE 'PASS: [9] Close raised NOT_PAID';
      ELSE
        v_fail := v_fail + 1;
        RAISE NOTICE 'FAIL: [9] Got %', SQLERRM;
      END IF;
    END;
  END IF;

  -- Check 10: Partial payment -> full payment moves unpaid/part_paid -> paid
  BEGIN
    IF v_total_paise > 1 THEN
      -- Reject/confirm already left 100 paise due; pay 50 then 50 (if 100 due)
      v_res := public.admin_record_payment(v_session_id, 50, 'cash');
      IF v_res->>'payment_status' <> 'part_paid' THEN
        v_fail := v_fail + 1;
        RAISE NOTICE 'FAIL: [10] Expected part_paid, got %', v_res;
      ELSE
        v_res := public.admin_record_payment(v_session_id, (v_res->>'balance_paise')::integer, 'upi_counter');
        IF v_res->>'payment_status' = 'paid' AND (v_res->>'balance_paise')::integer = 0 THEN
          v_pass := v_pass + 1;
          RAISE NOTICE 'PASS: [10] Partial then full payment moved to paid (balance=0)';
        ELSE
          v_fail := v_fail + 1;
          RAISE NOTICE 'FAIL: [10] Expected paid, got %', v_res;
        END IF;
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [10] Payment progression failed: %', SQLERRM;
  END;

  -- Check 11: Normal close succeeds once served & paid
  BEGIN
    v_res := public.admin_close_session(v_session_id, false, NULL);
    IF v_res->>'status' = 'closed' AND v_res->>'closed_reason' = 'normal' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [11] Normal close succeeded with closed_reason=normal';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [11] Unexpected close result: %', v_res;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [11] Normal close failed: %', SQLERRM;
  END;

  -- Check 12: Force close works with unserved order and rejects pending payments
  RESET ROLE;
  v_force_res := public.place_order(
    'demo-dhaba',
    v_table1_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_naan_id, 'quantity', 1))
  );
  v_force_session_id := (v_force_res->>'session_id')::uuid;
  v_force_order_id := (v_force_res->>'order_id')::uuid;

  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status)
  VALUES (v_demo_id, v_force_session_id, 100, 'upi_online', 'pending')
  RETURNING id INTO v_force_pay_id;

  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_user_id, 'role', 'authenticated')::text,
    true
  );
  SET LOCAL ROLE authenticated;

  BEGIN
    v_res := public.admin_close_session(v_force_session_id, true, 'Guest walked out');
    RESET ROLE;
    SELECT status INTO v_force_pay_status FROM public.payments WHERE id = v_force_pay_id;

    IF v_res->>'status' = 'closed'
       AND v_res->>'closed_reason' = 'forced: Guest walked out'
       AND v_force_pay_status = 'rejected' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [12] Force close succeeded and marked pending payment rejected';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [12] Unexpected force close state: res=%, pay_status=%', v_res, v_force_pay_status;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [12] Force close failed: %', SQLERRM;
  END;

  -- Check 13: anon cannot execute any of the four functions
  SET LOCAL ROLE anon;

  BEGIN
    PERFORM public.admin_set_order_status(v_force_order_id, 'preparing', NULL);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [13a] anon executed admin_set_order_status';
  EXCEPTION WHEN insufficient_privilege THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [13a] anon denied admin_set_order_status';
  END;

  BEGIN
    PERFORM public.admin_record_payment(v_force_session_id, 100, 'cash');
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [13b] anon executed admin_record_payment';
  EXCEPTION WHEN insufficient_privilege THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [13b] anon denied admin_record_payment';
  END;

  BEGIN
    PERFORM public.admin_resolve_payment(v_force_pay_id, 'confirm');
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [13c] anon executed admin_resolve_payment';
  EXCEPTION WHEN insufficient_privilege THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [13c] anon denied admin_resolve_payment';
  END;

  BEGIN
    PERFORM public.admin_close_session(v_force_session_id, true, NULL);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [13d] anon executed admin_close_session';
  EXCEPTION WHEN insufficient_privilege THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [13d] anon denied admin_close_session';
  END;

  RESET ROLE;

  RAISE NOTICE '========================================';
  RAISE NOTICE 'M8 CHECKS SUMMARY: % PASSED, % FAILED', v_pass, v_fail;
  RAISE NOTICE '========================================';
END;
$$;

ROLLBACK;
