-- =============================================================================
-- ScanDhaba M9 Verification Checks
-- Runs inside BEGIN ... ROLLBACK so NO test data is left behind.
-- Paste into Supabase SQL Editor AFTER running migrations 001 through 008.
-- Inspect the "Messages" / "Results" output for PASS / FAIL lines.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_pass integer := 0;
  v_fail integer := 0;

  v_demo_id uuid;
  v_table1_id uuid;
  v_table1_token text;
  v_table2_id uuid;
  v_table2_token text;
  v_item_id uuid;

  v_order_res jsonb;
  v_session_id uuid;
  v_total_paise integer;
  v_claim1 jsonb;
  v_claim2 jsonb;
  v_pending_count integer;
  v_i integer;
BEGIN
  SELECT id INTO v_demo_id FROM public.restaurants WHERE slug = 'demo-dhaba';
  IF v_demo_id IS NULL THEN
    RAISE EXCEPTION 'Seed data missing: demo-dhaba not found. Run 005_seed_demo.sql first.';
  END IF;

  SELECT id, qr_token INTO v_table1_id, v_table1_token
  FROM public.restaurant_tables
  WHERE restaurant_id = v_demo_id AND label = 'Table 1';

  SELECT id, qr_token INTO v_table2_id, v_table2_token
  FROM public.restaurant_tables
  WHERE restaurant_id = v_demo_id AND label = 'Table 2';

  SELECT id INTO v_item_id
  FROM public.menu_items
  WHERE restaurant_id = v_demo_id AND is_available = true AND is_archived = false
  LIMIT 1;

  IF v_table1_id IS NULL OR v_table2_id IS NULL OR v_item_id IS NULL THEN
    RAISE EXCEPTION 'Seed tables or available menu item missing for demo-dhaba.';
  END IF;

  -- Isolate Table 1 and Table 2 inside this rolled-back transaction.
  UPDATE public.table_sessions
  SET status = 'closed', closed_at = now(), closed_reason = 'test_setup'
  WHERE table_id IN (v_table1_id, v_table2_id) AND status = 'open';

  -- Ensure online payment is enabled with a test UPI ID inside this rollback.
  UPDATE public.restaurant_settings
  SET accept_orders = true,
      require_approval = false,
      online_payment_enabled = true,
      upi_id = 'demodhaba@okicici'
  WHERE restaurant_id = v_demo_id;

  -- Check 1: Wrong token raises INVALID_TABLE
  BEGIN
    PERFORM public.claim_upi_payment('demo-dhaba', 'wrong-token-0000000000000000');
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [1] Wrong token did not raise INVALID_TABLE';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'INVALID_TABLE' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [1] Wrong token raised INVALID_TABLE';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [1] Got %', SQLERRM;
    END IF;
  END;

  -- Check 2: Table with no open session raises NO_OPEN_SESSION
  BEGIN
    PERFORM public.claim_upi_payment('demo-dhaba', v_table2_token);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [2] No open session did not raise NO_OPEN_SESSION';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'NO_OPEN_SESSION' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [2] No open session raised NO_OPEN_SESSION';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [2] Got %', SQLERRM;
    END IF;
  END;

  -- Create an open session with one order on Table 1.
  v_order_res := public.place_order(
    'demo-dhaba',
    v_table1_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_item_id, 'quantity', 1))
  );
  v_session_id := (v_order_res->>'session_id')::uuid;
  v_total_paise := (v_order_res->>'total_paise')::integer;

  -- Check 3: online_payment_enabled = false raises ONLINE_PAYMENT_DISABLED
  UPDATE public.restaurant_settings
  SET online_payment_enabled = false
  WHERE restaurant_id = v_demo_id;

  BEGIN
    PERFORM public.claim_upi_payment('demo-dhaba', v_table1_token);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [3] Disabled online payment did not raise ONLINE_PAYMENT_DISABLED';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'ONLINE_PAYMENT_DISABLED' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [3] online_payment_enabled=false raised ONLINE_PAYMENT_DISABLED';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [3] Got %', SQLERRM;
    END IF;
  END;

  -- Restore online_payment_enabled = true.
  UPDATE public.restaurant_settings
  SET online_payment_enabled = true
  WHERE restaurant_id = v_demo_id;

  -- Check 4: First claim creates ONE pending payment equal to balance
  BEGIN
    v_claim1 := public.claim_upi_payment('demo-dhaba', v_table1_token);
    SELECT COUNT(*)::integer INTO v_pending_count
    FROM public.payments
    WHERE session_id = v_session_id AND method = 'upi_online' AND status = 'pending';

    IF (v_claim1->>'already_pending')::boolean = false
       AND (v_claim1->>'amount_paise')::integer = v_total_paise
       AND v_pending_count = 1
       AND NOT (v_claim1 ? 'payment_id')
       AND NOT (v_claim1 ? 'session_id') THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [4] First claim created 1 pending payment equal to balance (%) with no internal IDs', v_total_paise;
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [4] Unexpected claim1=% pending_count=%', v_claim1, v_pending_count;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [4] First claim failed: %', SQLERRM;
  END;

  -- Check 5: Second claim returns already_pending = true and still only 1 pending row
  BEGIN
    v_claim2 := public.claim_upi_payment('demo-dhaba', v_table1_token);
    SELECT COUNT(*)::integer INTO v_pending_count
    FROM public.payments
    WHERE session_id = v_session_id AND method = 'upi_online' AND status = 'pending';

    IF (v_claim2->>'already_pending')::boolean = true
       AND (v_claim2->>'amount_paise')::integer = v_total_paise
       AND v_pending_count = 1 THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [5] Second claim returned already_pending=true and kept 1 row';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [5] Unexpected claim2=% pending_count=%', v_claim2, v_pending_count;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [5] Second claim failed: %', SQLERRM;
  END;

  -- Check 6: After 5 rejected claims, next claim raises TOO_MANY_CLAIMS
  UPDATE public.payments
  SET status = 'rejected'
  WHERE session_id = v_session_id AND method = 'upi_online' AND status = 'pending';

  FOR v_i IN 1..4 LOOP
    INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status)
    VALUES (v_demo_id, v_session_id, v_total_paise, 'upi_online', 'rejected');
  END LOOP;

  BEGIN
    PERFORM public.claim_upi_payment('demo-dhaba', v_table1_token);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [6] Claim after 5 rejected did not raise TOO_MANY_CLAIMS';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'TOO_MANY_CLAIMS' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [6] Claim after 5 rejected raised TOO_MANY_CLAIMS';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [6] Got %', SQLERRM;
    END IF;
  END;

  -- Check 7: Fully paid session raises NOTHING_DUE
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
  VALUES (v_demo_id, v_session_id, v_total_paise, 'cash', 'confirmed', now());

  BEGIN
    PERFORM public.claim_upi_payment('demo-dhaba', v_table1_token);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [7] Paid session did not raise NOTHING_DUE';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'NOTHING_DUE' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [7] Paid session raised NOTHING_DUE';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [7] Got %', SQLERRM;
    END IF;
  END;

  -- Check 8: anon and authenticated cannot execute claim_upi_payment
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM public.claim_upi_payment('demo-dhaba', v_table1_token);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [8a] anon executed claim_upi_payment';
  EXCEPTION WHEN insufficient_privilege THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [8a] anon denied claim_upi_payment';
  END;
  RESET ROLE;

  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.claim_upi_payment('demo-dhaba', v_table1_token);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [8b] authenticated executed claim_upi_payment';
  EXCEPTION WHEN insufficient_privilege THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [8b] authenticated denied claim_upi_payment';
  END;
  RESET ROLE;

  RAISE NOTICE '========================================';
  RAISE NOTICE 'M9 CHECKS SUMMARY: % PASSED, % FAILED', v_pass, v_fail;
  RAISE NOTICE '========================================';
END;
$$;

ROLLBACK;
