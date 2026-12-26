-- =============================================================================
-- ScanDhaba M14 Verification Checks (Bills)
-- Runs inside BEGIN ... ROLLBACK so NO test data is left behind.
-- Paste into Supabase SQL Editor AFTER running migrations 001..011
-- (and linking an admin user to demo-dhaba via 006_link_admin_user.sql.example).
-- Inspect the "Messages" output for PASS / FAIL lines.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_pass integer := 0;
  v_fail integer := 0;

  v_demo_id uuid;
  v_cafe_id uuid;
  v_admin_user_id uuid;
  v_non_member_id uuid := '00000000-0000-4000-8000-000000000099';

  v_demo_table_id uuid;
  v_demo_table_token text;
  v_demo_item_id uuid;
  v_demo_item_name text;
  v_demo_item_price integer;

  v_cafe_table_id uuid;
  v_cafe_table_token text;
  v_cafe_item_id uuid;

  v_prev_demo_max integer;
  v_prev_cafe_max integer;
  v_prev_prefix text;

  v_res jsonb;
  v_s1_id uuid;
  v_s1_no integer;
  v_s1_prefix text;
  v_s1_label text;

  v_s2_id uuid;
  v_s2_no integer;
  v_s2_prefix text;

  v_cafe_s_id uuid;
  v_cafe_s_no integer;

  v_order1_id uuid;
  v_order2_id uuid;
  v_order3_id uuid;
  v_order_cancel_id uuid;
  v_order_pending_id uuid;

  v_detail jsonb;
  v_sum_bill integer;
  v_sum_paid integer;
  v_sum_balance integer;

  v_line_count integer;
  v_merged_qty integer;
  v_diff_price_lines integer;
  v_no_charge_session_id uuid;
  v_no_charge_order_id uuid;
  v_no_charge_detail jsonb;
  v_bad_count integer;
  v_dummy_uuid uuid := gen_random_uuid();
BEGIN
  SELECT id INTO v_demo_id FROM public.restaurants WHERE slug = 'demo-dhaba';
  SELECT id INTO v_cafe_id FROM public.restaurants WHERE slug = 'test-cafe';

  IF v_demo_id IS NULL OR v_cafe_id IS NULL THEN
    RAISE EXCEPTION 'PRECONDITION FAILED: demo-dhaba and test-cafe must exist (005_seed_demo.sql).';
  END IF;

  SELECT user_id INTO v_admin_user_id
  FROM public.restaurant_members
  WHERE restaurant_id = v_demo_id
  LIMIT 1;

  IF v_admin_user_id IS NULL THEN
    RAISE EXCEPTION 'PRECONDITION FAILED: Link an admin user to demo-dhaba first (006_link_admin_user.sql.example).';
  END IF;

  -- Check 1: All existing sessions have NOT NULL bill_no & bill_prefix, unique per restaurant, min = 1
  SELECT COUNT(*) INTO v_bad_count
  FROM public.table_sessions
  WHERE bill_no IS NULL OR bill_prefix IS NULL;

  IF v_bad_count = 0 THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [1a] All existing table_sessions have bill_no and bill_prefix';
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [1a] % sessions missing bill_no or bill_prefix', v_bad_count;
  END IF;

  SELECT COUNT(*) INTO v_bad_count
  FROM (
    SELECT restaurant_id, bill_no
    FROM public.table_sessions
    GROUP BY restaurant_id, bill_no
    HAVING COUNT(*) > 1
  ) dup;

  IF v_bad_count = 0 THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [1b] No duplicate (restaurant_id, bill_no) rows exist';
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [1b] Found % duplicate bill_no groups', v_bad_count;
  END IF;

  SELECT COUNT(*) INTO v_bad_count
  FROM (
    SELECT restaurant_id, MIN(bill_no) AS min_no
    FROM public.table_sessions
    GROUP BY restaurant_id
    HAVING MIN(bill_no) <> 1
  ) bad_min;

  IF v_bad_count = 0 THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [1c] Existing session numbering starts at 1 per restaurant';
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [1c] % restaurants do not start at bill_no 1', v_bad_count;
  END IF;

  -- Check 2: bill_label helper exact format
  IF public.bill_label('SD', 123) = 'SD-000123' AND public.bill_label('AB', 7) = 'AB-000007' THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [2] bill_label formats SD-000123 and AB-000007 correctly';
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [2] bill_label mismatch: %, %', public.bill_label('SD', 123), public.bill_label('AB', 7);
  END IF;

  -- Prepare deterministic fixtures
  SELECT id, qr_token INTO v_demo_table_id, v_demo_table_token
  FROM public.restaurant_tables WHERE restaurant_id = v_demo_id ORDER BY sort_order LIMIT 1;

  SELECT id, name, price_paise INTO v_demo_item_id, v_demo_item_name, v_demo_item_price
  FROM public.menu_items WHERE restaurant_id = v_demo_id AND is_available = true AND is_archived = false ORDER BY sort_order LIMIT 1;

  SELECT id, qr_token INTO v_cafe_table_id, v_cafe_table_token
  FROM public.restaurant_tables WHERE restaurant_id = v_cafe_id ORDER BY sort_order LIMIT 1;

  SELECT id INTO v_cafe_item_id
  FROM public.menu_items WHERE restaurant_id = v_cafe_id AND is_available = true AND is_archived = false ORDER BY sort_order LIMIT 1;

  SELECT COALESCE(MAX(bill_no), 0) INTO v_prev_demo_max FROM public.table_sessions WHERE restaurant_id = v_demo_id;
  SELECT COALESCE(MAX(bill_no), 0) INTO v_prev_cafe_max FROM public.table_sessions WHERE restaurant_id = v_cafe_id;
  SELECT COALESCE(bill_prefix, 'SD') INTO v_prev_prefix FROM public.restaurant_profile WHERE restaurant_id = v_demo_id;

  -- Close any open session on the chosen test tables inside this rolled-back tx
  UPDATE public.table_sessions SET status = 'closed', closed_at = now(), closed_reason = 'test_setup'
  WHERE table_id IN (v_demo_table_id, v_cafe_table_id) AND status = 'open';

  UPDATE public.restaurant_settings SET accept_orders = true, require_approval = false
  WHERE restaurant_id IN (v_demo_id, v_cafe_id);

  -- Check 3: New session via place_order gets previous max + 1
  v_res := public.place_order(
    'demo-dhaba',
    v_demo_table_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_demo_item_id, 'quantity', 2))
  );
  v_s1_id := (v_res->>'session_id')::uuid;
  v_order1_id := (v_res->>'order_id')::uuid;

  SELECT bill_no, bill_prefix INTO v_s1_no, v_s1_prefix
  FROM public.table_sessions WHERE id = v_s1_id;
  v_s1_label := public.bill_label(v_s1_prefix, v_s1_no);

  IF v_s1_no = v_prev_demo_max + 1 AND v_s1_prefix = v_prev_prefix THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [3] place_order assigned next sequential bill_no % (%)', v_s1_no, v_s1_label;
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [3] Expected bill_no % prefix %, got % prefix %', v_prev_demo_max + 1, v_prev_prefix, v_s1_no, v_s1_prefix;
  END IF;

  -- Check 4: Second restaurant numbered independently
  v_res := public.place_order(
    'test-cafe',
    v_cafe_table_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_cafe_item_id, 'quantity', 1))
  );
  v_cafe_s_id := (v_res->>'session_id')::uuid;
  SELECT bill_no INTO v_cafe_s_no FROM public.table_sessions WHERE id = v_cafe_s_id;

  IF v_cafe_s_no = v_prev_cafe_max + 1 THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [4] test-cafe numbered independently (bill_no=%)', v_cafe_s_no;
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [4] Expected test-cafe bill_no %, got %', v_prev_cafe_max + 1, v_cafe_s_no;
  END IF;

  -- Check 5: Changing bill_prefix does NOT alter existing session; new session uses new prefix
  UPDATE public.restaurant_profile SET bill_prefix = 'DH' WHERE restaurant_id = v_demo_id;
  UPDATE public.table_sessions SET status = 'closed', closed_at = now(), closed_reason = 'test_setup' WHERE id = v_s1_id;

  v_res := public.place_order(
    'demo-dhaba',
    v_demo_table_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_demo_item_id, 'quantity', 1))
  );
  v_s2_id := (v_res->>'session_id')::uuid;
  SELECT bill_no, bill_prefix INTO v_s2_no, v_s2_prefix FROM public.table_sessions WHERE id = v_s2_id;

  SELECT bill_prefix INTO v_s1_prefix FROM public.table_sessions WHERE id = v_s1_id;

  IF v_s1_prefix = v_prev_prefix AND v_s2_prefix = 'DH' AND v_s2_no = v_s1_no + 1 THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [5] Old session kept prefix %, new session used DH (bill_no=%)', v_s1_prefix, v_s2_no;
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [5] Prefix snapshot mismatch: old=%, new=% (no=%)', v_s1_prefix, v_s2_prefix, v_s2_no;
  END IF;

  -- Re-open s1 for rich admin_bill_detail checks (keep s2 closed so unique open index stays valid)
  UPDATE public.table_sessions SET status = 'closed', closed_at = now(), closed_reason = 'test_setup' WHERE id = v_s2_id;
  UPDATE public.table_sessions SET status = 'open', closed_at = NULL, closed_reason = NULL WHERE id = v_s1_id;

  -- Add same item again at same price (should merge), same item at different price (separate line),
  -- cancelled order, pending_approval order, and mixed cash + upi payments.
  v_res := public.place_order(
    'demo-dhaba',
    v_demo_table_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_demo_item_id, 'quantity', 3))
  );
  v_order2_id := (v_res->>'order_id')::uuid;

  -- Change item price temporarily for a third order (tests same name, different unit price)
  UPDATE public.menu_items SET price_paise = v_demo_item_price + 2000 WHERE id = v_demo_item_id;
  v_res := public.place_order(
    'demo-dhaba',
    v_demo_table_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_demo_item_id, 'quantity', 1))
  );
  v_order3_id := (v_res->>'order_id')::uuid;

  -- Cancelled order (excluded from lines & totals, included in orders)
  v_res := public.place_order(
    'demo-dhaba',
    v_demo_table_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_demo_item_id, 'quantity', 5))
  );
  v_order_cancel_id := (v_res->>'order_id')::uuid;
  UPDATE public.orders SET status = 'cancelled' WHERE id = v_order_cancel_id;

  -- Pending approval order (excluded from lines & totals, included in orders)
  UPDATE public.restaurant_settings SET require_approval = true WHERE restaurant_id = v_demo_id;
  v_res := public.place_order(
    'demo-dhaba',
    v_demo_table_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_demo_item_id, 'quantity', 4))
  );
  v_order_pending_id := (v_res->>'order_id')::uuid;

  -- Confirmed cash + upi_online payments
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
  VALUES
    (v_demo_id, v_s1_id, 1000, 'cash', 'confirmed', now()),
    (v_demo_id, v_s1_id, 2000, 'upi_online', 'confirmed', now());

  -- Impersonate demo-dhaba admin for admin_bill_detail checks
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_user_id, 'role', 'authenticated')::text,
    true
  );
  SET LOCAL ROLE authenticated;

  v_detail := public.admin_bill_detail(v_s1_id);

  -- Check 6: admin_bill_detail totals match session_summary
  SELECT bill_paise, paid_paise, balance_paise
    INTO v_sum_bill, v_sum_paid, v_sum_balance
  FROM public.session_summary
  WHERE session_id = v_s1_id;

  IF (v_detail->'totals'->>'bill_paise')::integer = v_sum_bill
     AND (v_detail->'totals'->>'paid_paise')::integer = v_sum_paid
     AND (v_detail->'totals'->>'balance_paise')::integer = v_sum_balance THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [6] admin_bill_detail totals match session_summary (bill=%, paid=%, bal=%)', v_sum_bill, v_sum_paid, v_sum_balance;
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [6] Totals mismatch: detail=%, summary=(%, %, %)', v_detail->'totals', v_sum_bill, v_sum_paid, v_sum_balance;
  END IF;

  -- Check 7: cash_paise + upi_paise = paid_paise
  IF (v_detail->'totals'->>'cash_paise')::integer + (v_detail->'totals'->>'upi_paise')::integer
       = (v_detail->'totals'->>'paid_paise')::integer THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [7] cash_paise + upi_paise equals paid_paise';
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [7] Method split mismatch: %', v_detail->'totals';
  END IF;

  -- Check 8: cancelled & pending_approval excluded from lines but included in orders
  v_line_count := jsonb_array_length(v_detail->'lines');
  SELECT (el->>'quantity')::integer INTO v_merged_qty
  FROM jsonb_array_elements(v_detail->'lines') el
  WHERE el->>'name' = v_demo_item_name
    AND (el->>'unit_price_paise')::integer = v_demo_item_price;

  SELECT COUNT(*) INTO v_diff_price_lines
  FROM jsonb_array_elements(v_detail->'lines') el
  WHERE el->>'name' = v_demo_item_name;

  IF v_line_count = 2
     AND v_merged_qty = 5
     AND v_diff_price_lines = 2
     AND jsonb_array_length(v_detail->'orders') = 5 THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [8] Merged same-price qty=5, kept different price separate (2 lines), orders includes all 5';
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [8] lines=%, merged_qty=%, diff_lines=%, orders=%',
      v_line_count, v_merged_qty, v_diff_price_lines, jsonb_array_length(v_detail->'orders');
  END IF;

  -- Check 9: no customer_name or customer_phone leaked anywhere in JSON
  IF position('customer_name' in v_detail::text) = 0
     AND position('customer_phone' in v_detail::text) = 0 THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [9] admin_bill_detail JSON omits customer_name and customer_phone';
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [9] Customer contact keys leaked in admin_bill_detail JSON';
  END IF;

  -- Check 10: no_charge when every order is cancelled
  RESET ROLE;
  UPDATE public.table_sessions SET status = 'closed', closed_at = now(), closed_reason = 'test_setup' WHERE id = v_s1_id;
  UPDATE public.restaurant_settings SET require_approval = false WHERE restaurant_id = v_demo_id;
  v_res := public.place_order(
    'demo-dhaba',
    v_demo_table_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_demo_item_id, 'quantity', 1))
  );
  v_no_charge_session_id := (v_res->>'session_id')::uuid;
  v_no_charge_order_id := (v_res->>'order_id')::uuid;
  UPDATE public.orders SET status = 'cancelled' WHERE id = v_no_charge_order_id;

  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_user_id, 'role', 'authenticated')::text,
    true
  );
  SET LOCAL ROLE authenticated;

  v_no_charge_detail := public.admin_bill_detail(v_no_charge_session_id);
  IF v_no_charge_detail->'totals'->>'payment_status' = 'no_charge'
     AND (v_no_charge_detail->'totals'->>'bill_paise')::integer = 0 THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [10] payment_status is no_charge when all orders cancelled';
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [10] Expected no_charge, got %', v_no_charge_detail->'totals';
  END IF;

  -- Check 11: NOT_FOUND for random uuid
  BEGIN
    PERFORM public.admin_bill_detail(v_dummy_uuid);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [11] Random uuid did not raise NOT_FOUND';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'NOT_FOUND' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [11] Random uuid raised NOT_FOUND';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [11] Got %', SQLERRM;
    END IF;
  END;

  -- Check 12: FORBIDDEN for non-member
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_non_member_id, 'role', 'authenticated')::text,
    true
  );
  BEGIN
    PERFORM public.admin_bill_detail(v_s1_id);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [12] Non-member did not raise FORBIDDEN';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'FORBIDDEN' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [12] Non-member raised FORBIDDEN';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [12] Got %', SQLERRM;
    END IF;
  END;

  -- Check 13: authenticated cannot select from bill_counters
  BEGIN
    PERFORM * FROM public.bill_counters LIMIT 1;
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [13] authenticated read bill_counters';
  EXCEPTION WHEN insufficient_privilege THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [13] authenticated denied access to bill_counters';
  END;

  -- Check 14: anon cannot execute admin_bill_detail
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM public.admin_bill_detail(v_s1_id);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [14] anon executed admin_bill_detail';
  EXCEPTION WHEN insufficient_privilege THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [14] anon denied admin_bill_detail';
  END;

  RESET ROLE;

  RAISE NOTICE '========================================';
  RAISE NOTICE 'M14 CHECKS SUMMARY: % PASSED, % FAILED', v_pass, v_fail;
  RAISE NOTICE '========================================';
END;
$$;

ROLLBACK;
