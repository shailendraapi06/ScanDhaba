-- =============================================================================
-- ScanDhaba M2 Verification Checks
-- Runs inside BEGIN ... ROLLBACK so NO test data is left behind.
-- Paste into Supabase SQL Editor AFTER running migrations 001 through 005.
-- Inspect the "Messages" / "Results" output for PASS / FAIL lines.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_pass integer := 0;
  v_fail integer := 0;

  v_demo_id uuid;
  v_test_cafe_id uuid;
  v_table1_id uuid;
  v_table1_token text;

  v_naan_id uuid;
  v_pbm_id uuid;
  v_cold_coffee_id uuid;
  v_test_cafe_cat_id uuid;

  v_res1 jsonb;
  v_res2 jsonb;
  v_res3 jsonb;
  v_session_id uuid;
  v_bill_12 integer;
  v_order3_total integer;
  v_sum record;
  v_err text;
  v_detail text;
BEGIN
  -- Lookup seed data IDs
  SELECT id INTO v_demo_id FROM public.restaurants WHERE slug = 'demo-dhaba';
  SELECT id INTO v_test_cafe_id FROM public.restaurants WHERE slug = 'test-cafe';

  SELECT id, qr_token INTO v_table1_id, v_table1_token
  FROM public.restaurant_tables
  WHERE restaurant_id = v_demo_id AND label = 'Table 1';

  SELECT id INTO v_naan_id
  FROM public.menu_items
  WHERE restaurant_id = v_demo_id AND name = 'Butter Naan';

  SELECT id INTO v_pbm_id
  FROM public.menu_items
  WHERE restaurant_id = v_demo_id AND name = 'Paneer Butter Masala';

  SELECT id INTO v_cold_coffee_id
  FROM public.menu_items
  WHERE restaurant_id = v_demo_id AND name = 'Cold Coffee';

  SELECT id INTO v_test_cafe_cat_id
  FROM public.menu_categories
  WHERE restaurant_id = v_test_cafe_id
  LIMIT 1;

  IF v_demo_id IS NULL OR v_test_cafe_id IS NULL OR v_table1_id IS NULL
     OR v_naan_id IS NULL OR v_pbm_id IS NULL OR v_cold_coffee_id IS NULL
     OR v_test_cafe_cat_id IS NULL THEN
    RAISE EXCEPTION 'Seed data missing. Run 005_seed_demo.sql before m2_checks.sql.';
  END IF;

  -- ---------------------------------------------------------------------------
  -- Check 1: place_order creates session, order_no=1, exact paise & 5% tax
  -- ---------------------------------------------------------------------------
  BEGIN
    v_res1 := public.place_order(
      'demo-dhaba',
      v_table1_token,
      jsonb_build_array(
        jsonb_build_object('menu_item_id', v_naan_id, 'quantity', 2, 'note', 'Extra butter'),
        jsonb_build_object('menu_item_id', v_pbm_id,  'quantity', 1)
      ),
      'Less spicy',
      'Aarav',
      '9876543210'
    );

    v_session_id := (v_res1->>'session_id')::uuid;

    IF (v_res1->>'order_no')::integer = 1
       AND (v_res1->>'subtotal_paise')::integer = 35000
       AND (v_res1->>'tax_paise')::integer = 1750
       AND (v_res1->>'service_paise')::integer = 0
       AND (v_res1->>'total_paise')::integer = 36750
       AND v_res1->>'status' = 'new' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [1] First place_order created order_no=1, subtotal=35000, tax=1750, total=36750';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [1] Unexpected result: %', v_res1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [1] Unexpected exception: %', SQLERRM;
  END;

  -- ---------------------------------------------------------------------------
  -- Check 2: Second place_order joins the SAME session and gets order_no=2
  -- ---------------------------------------------------------------------------
  BEGIN
    v_res2 := public.place_order(
      'demo-dhaba',
      v_table1_token,
      jsonb_build_array(
        jsonb_build_object('menu_item_id', v_naan_id, 'quantity', 1)
      )
    );

    IF (v_res2->>'session_id')::uuid = v_session_id
       AND (v_res2->>'order_no')::integer = 2 THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [2] Second place_order joined same session with order_no=2';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [2] Unexpected result: % (expected session %)', v_res2, v_session_id;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [2] Unexpected exception: %', SQLERRM;
  END;

  -- ---------------------------------------------------------------------------
  -- Check 3: Unavailable item (Cold Coffee) raises ITEM_UNAVAILABLE
  -- ---------------------------------------------------------------------------
  BEGIN
    PERFORM public.place_order(
      'demo-dhaba',
      v_table1_token,
      jsonb_build_array(
        jsonb_build_object('menu_item_id', v_cold_coffee_id, 'quantity', 1)
      )
    );
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [3] Ordering Cold Coffee did not raise ITEM_UNAVAILABLE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT, v_detail = PG_EXCEPTION_DETAIL;
    IF v_err = 'ITEM_UNAVAILABLE' AND v_detail LIKE '%' || v_cold_coffee_id::text || '%' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [3] Cold Coffee raised ITEM_UNAVAILABLE with detail %', v_detail;
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [3] Got error=% detail=%', v_err, v_detail;
    END IF;
  END;

  -- ---------------------------------------------------------------------------
  -- Check 4: Invalid token, quantity 0, quantity 21, empty array
  -- ---------------------------------------------------------------------------
  -- 4a: Wrong token
  BEGIN
    PERFORM public.place_order(
      'demo-dhaba',
      'wrong-token-0000000000000000',
      jsonb_build_array(jsonb_build_object('menu_item_id', v_naan_id, 'quantity', 1))
    );
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [4a] Wrong token did not raise INVALID_TABLE';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'INVALID_TABLE' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [4a] Wrong token raised INVALID_TABLE';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [4a] Wrong token raised %', SQLERRM;
    END IF;
  END;

  -- 4b: Quantity 0
  BEGIN
    PERFORM public.place_order(
      'demo-dhaba',
      v_table1_token,
      jsonb_build_array(jsonb_build_object('menu_item_id', v_naan_id, 'quantity', 0))
    );
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [4b] Quantity 0 did not raise INVALID_QUANTITY';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'INVALID_QUANTITY' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [4b] Quantity 0 raised INVALID_QUANTITY';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [4b] Quantity 0 raised %', SQLERRM;
    END IF;
  END;

  -- 4c: Quantity 21
  BEGIN
    PERFORM public.place_order(
      'demo-dhaba',
      v_table1_token,
      jsonb_build_array(jsonb_build_object('menu_item_id', v_naan_id, 'quantity', 21))
    );
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [4c] Quantity 21 did not raise INVALID_QUANTITY';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'INVALID_QUANTITY' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [4c] Quantity 21 raised INVALID_QUANTITY';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [4c] Quantity 21 raised %', SQLERRM;
    END IF;
  END;

  -- 4d: Empty items array
  BEGIN
    PERFORM public.place_order('demo-dhaba', v_table1_token, '[]'::jsonb);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [4d] Empty array did not raise EMPTY_ORDER';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'EMPTY_ORDER' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [4d] Empty array raised EMPTY_ORDER';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [4d] Empty array raised %', SQLERRM;
    END IF;
  END;

  -- ---------------------------------------------------------------------------
  -- Check 5: accept_orders = false raises ORDERING_PAUSED (restore afterwards)
  -- ---------------------------------------------------------------------------
  UPDATE public.restaurant_settings
  SET accept_orders = false
  WHERE restaurant_id = v_demo_id;

  BEGIN
    PERFORM public.place_order(
      'demo-dhaba',
      v_table1_token,
      jsonb_build_array(jsonb_build_object('menu_item_id', v_naan_id, 'quantity', 1))
    );
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [5] Paused restaurant did not raise ORDERING_PAUSED';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'ORDERING_PAUSED' THEN
      v_pass := v_pass + 1;
      RAISE NOTICE 'PASS: [5] accept_orders=false raised ORDERING_PAUSED';
    ELSE
      v_fail := v_fail + 1;
      RAISE NOTICE 'FAIL: [5] Paused restaurant raised %', SQLERRM;
    END IF;
  END;

  UPDATE public.restaurant_settings
  SET accept_orders = true
  WHERE restaurant_id = v_demo_id;

  -- ---------------------------------------------------------------------------
  -- Check 6: session_summary derived payment states
  -- ---------------------------------------------------------------------------
  v_bill_12 := (v_res1->>'total_paise')::integer + (v_res2->>'total_paise')::integer;

  SELECT * INTO v_sum FROM public.session_summary WHERE session_id = v_session_id;
  IF v_sum.bill_paise = v_bill_12
     AND v_sum.paid_paise = 0
     AND v_sum.balance_paise = v_bill_12
     AND v_sum.payment_status = 'unpaid'
     AND v_sum.has_pending_payment = false THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [6a] session_summary unpaid state correct (bill=%)', v_bill_12;
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [6a] Unexpected unpaid summary: %', v_sum;
  END IF;

  -- Confirm cash payment equal to bill -> paid, balance 0
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
  VALUES (v_demo_id, v_session_id, v_bill_12, 'cash', 'confirmed', now());

  SELECT * INTO v_sum FROM public.session_summary WHERE session_id = v_session_id;
  IF v_sum.paid_paise = v_bill_12
     AND v_sum.balance_paise = 0
     AND v_sum.payment_status = 'paid' THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [6b] session_summary became paid with balance=0';
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [6b] Unexpected paid summary: %', v_sum;
  END IF;

  -- Add one more order -> part_paid with balance equal to new order total
  v_res3 := public.place_order(
    'demo-dhaba',
    v_table1_token,
    jsonb_build_array(jsonb_build_object('menu_item_id', v_naan_id, 'quantity', 1))
  );
  v_order3_total := (v_res3->>'total_paise')::integer;

  SELECT * INTO v_sum FROM public.session_summary WHERE session_id = v_session_id;
  IF v_sum.bill_paise = v_bill_12 + v_order3_total
     AND v_sum.paid_paise = v_bill_12
     AND v_sum.balance_paise = v_order3_total
     AND v_sum.payment_status = 'part_paid' THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [6c] session_summary became part_paid with balance=%', v_order3_total;
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [6c] Unexpected part_paid summary: %', v_sum;
  END IF;

  -- Insert pending upi_online payment -> has_pending_payment=true, paid_paise unchanged
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status)
  VALUES (v_demo_id, v_session_id, v_order3_total, 'upi_online', 'pending');

  SELECT * INTO v_sum FROM public.session_summary WHERE session_id = v_session_id;
  IF v_sum.has_pending_payment = true AND v_sum.paid_paise = v_bill_12 THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [6d] Pending UPI claim sets has_pending_payment=true without changing paid_paise';
  ELSE
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [6d] Unexpected pending summary: %', v_sum;
  END IF;

  -- ---------------------------------------------------------------------------
  -- Check 7: Partial unique index prevents second open session on same table
  -- ---------------------------------------------------------------------------
  BEGIN
    INSERT INTO public.table_sessions (restaurant_id, table_id, status)
    VALUES (v_demo_id, v_table1_id, 'open');
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [7] Second open session for Table 1 was allowed';
  EXCEPTION WHEN unique_violation THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [7] Second open session blocked by partial unique index';
  END;

  -- ---------------------------------------------------------------------------
  -- Check 8: Composite FK prevents cross-restaurant category reference
  -- ---------------------------------------------------------------------------
  BEGIN
    INSERT INTO public.menu_items (restaurant_id, category_id, name, price_paise)
    VALUES (v_demo_id, v_test_cafe_cat_id, 'Cross Tenant Dish', 10000);
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [8] Cross-restaurant category reference was allowed';
  EXCEPTION WHEN foreign_key_violation THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [8] Cross-restaurant category reference blocked by composite FK';
  END;

  -- ---------------------------------------------------------------------------
  -- Check 9: anon role cannot SELECT orders or EXECUTE place_order
  -- ---------------------------------------------------------------------------
  SET LOCAL ROLE anon;

  BEGIN
    PERFORM 1 FROM public.orders LIMIT 1;
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [9a] anon was able to SELECT from orders';
  EXCEPTION WHEN insufficient_privilege THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [9a] anon denied SELECT on orders';
  END;

  BEGIN
    PERFORM public.place_order(
      'demo-dhaba',
      v_table1_token,
      jsonb_build_array(jsonb_build_object('menu_item_id', v_naan_id, 'quantity', 1))
    );
    v_fail := v_fail + 1;
    RAISE NOTICE 'FAIL: [9b] anon was able to EXECUTE place_order';
  EXCEPTION WHEN insufficient_privilege THEN
    v_pass := v_pass + 1;
    RAISE NOTICE 'PASS: [9b] anon denied EXECUTE on place_order';
  END;

  RESET ROLE;

  -- ---------------------------------------------------------------------------
  -- Final summary
  -- ---------------------------------------------------------------------------
  RAISE NOTICE '========================================';
  RAISE NOTICE 'M2 CHECKS SUMMARY: % PASSED, % FAILED', v_pass, v_fail;
  RAISE NOTICE '========================================';
END;
$$;

ROLLBACK;
