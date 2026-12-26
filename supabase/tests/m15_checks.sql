-- =============================================================================
-- ScanDhaba M15 Verification Checks (History)
-- Runs inside BEGIN ... ROLLBACK so NO test data is left behind.
-- Paste into Supabase SQL Editor AFTER running migrations 001 through 012
-- (and linking an admin user to demo-dhaba via 006_link_admin_user.sql.example).
-- Inspect the "Messages" tab for PASS / FAIL lines and final summary.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_pass integer := 0;
  v_fail integer := 0;

  v_admin_user_id uuid;
  v_non_member_id uuid := '00000000-0000-4000-8000-000000000099';

  v_r1_id uuid;
  v_r2_id uuid;
  v_t1_id uuid;
  v_t2_id uuid;
  v_r2_t1_id uuid;
  v_cat1_id uuid;
  v_item1_id uuid;
  v_item2_id uuid;

  -- Acceptance day fixtures (business_day_start = 04:00 IST)
  v_day date := DATE '2026-10-15';
  v_prev_day date := DATE '2026-10-14';
  v_sa uuid; -- Bill A: 50000 cash
  v_sb uuid; -- Bill B: 30000 upi_online
  v_sc uuid; -- Bill C: 20000 unpaid (with rejected + pending payments)
  v_sd uuid; -- Bill D (prev day): 40000 mixed (20000 cash + 20000 upi_counter)
  v_se uuid; -- Bill E (prev day): cancelled-only -> no_charge
  v_sf uuid; -- Bill F (next calendar day 01:00 IST, belongs to v_day because bds=04:00)
  v_sg uuid; -- Bill G (v_day + 1 at 05:00 IST, belongs to v_day + 1)

  v_oa uuid;
  v_ob uuid;
  v_oc uuid;
  v_od uuid;
  v_oe uuid;
  v_of uuid;
  v_og uuid;

  v_tot record;
  v_otot record;
  v_row record;
  v_count integer;
  v_arr_p1 uuid[];
  v_arr_p2 uuid[];
  v_arr_asc uuid[];
  v_arr_desc uuid[];
  v_sum_bills bigint;
  v_sum_cash bigint;
  v_sum_upi bigint;
  v_sum_unpaid bigint;
  v_can_exec boolean;
BEGIN
  -- Reuse an existing linked auth user so restaurant_members FK passes.
  SELECT user_id INTO v_admin_user_id
  FROM public.restaurant_members
  LIMIT 1;

  IF v_admin_user_id IS NULL THEN
    RAISE EXCEPTION 'No user found in restaurant_members. Run 006_link_admin_user.sql.example first.';
  END IF;

  -- Create isolated throwaway restaurants inside this rolled-back transaction.
  INSERT INTO public.restaurants (name, slug, is_active)
  VALUES ('M15 Test Dhaba', 'm15-test-dhaba', true)
  RETURNING id INTO v_r1_id;

  INSERT INTO public.restaurants (name, slug, is_active)
  VALUES ('M15 Other Cafe', 'm15-other-cafe', true)
  RETURNING id INTO v_r2_id;

  INSERT INTO public.restaurant_members (restaurant_id, user_id, role)
  VALUES (v_r1_id, v_admin_user_id, 'owner');

  -- Set business_day_start = 04:00 IST for deterministic boundary checks.
  UPDATE public.restaurant_profile
  SET business_day_start = time '04:00'
  WHERE restaurant_id = v_r1_id;

  INSERT INTO public.restaurant_tables (restaurant_id, label, sort_order)
  VALUES (v_r1_id, 'T1', 1) RETURNING id INTO v_t1_id;

  INSERT INTO public.restaurant_tables (restaurant_id, label, sort_order)
  VALUES (v_r1_id, 'T2', 2) RETURNING id INTO v_t2_id;

  INSERT INTO public.restaurant_tables (restaurant_id, label, sort_order)
  VALUES (v_r2_id, 'Other T1', 1) RETURNING id INTO v_r2_t1_id;

  INSERT INTO public.menu_categories (restaurant_id, name, sort_order)
  VALUES (v_r1_id, 'Mains', 1) RETURNING id INTO v_cat1_id;

  INSERT INTO public.menu_items (restaurant_id, category_id, name, price_paise, is_veg, is_available, is_archived, sort_order)
  VALUES (v_r1_id, v_cat1_id, 'Butter Naan', 5000, true, true, false, 1) RETURNING id INTO v_item1_id;

  INSERT INTO public.menu_items (restaurant_id, category_id, name, price_paise, is_veg, is_available, is_archived, sort_order)
  VALUES (v_r1_id, v_cat1_id, 'Dal Makhani', 20000, true, true, false, 2) RETURNING id INTO v_item2_id;

  -- === Day v_day (2026-10-15) acceptance bills: A, B, C ===
  -- Bill A: 50000 paise paid in cash
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at)
  VALUES (v_r1_id, v_t1_id, 'closed', (v_day + time '12:00') AT TIME ZONE 'Asia/Kolkata', (v_day + time '12:45') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_sa;
  INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
  VALUES (v_r1_id, v_sa, 1, 'served', 50000, 0, 0, 50000, (v_day + time '12:05') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_oa;
  INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
  VALUES (v_oa, v_item2_id, 'Dal Makhani', 20000, 2), (v_oa, v_item1_id, 'Butter Naan', 5000, 2);
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
  VALUES (v_r1_id, v_sa, 50000, 'cash', 'confirmed', (v_day + time '12:40') AT TIME ZONE 'Asia/Kolkata');

  -- Bill B: 30000 paise paid by UPI (upi_online)
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at)
  VALUES (v_r1_id, v_t2_id, 'closed', (v_day + time '13:00') AT TIME ZONE 'Asia/Kolkata', (v_day + time '13:50') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_sb;
  INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
  VALUES (v_r1_id, v_sb, 2, 'served', 30000, 0, 0, 30000, (v_day + time '13:05') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_ob;
  INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
  VALUES (v_ob, v_item2_id, 'Dal Makhani', 20000, 1), (v_ob, v_item1_id, 'Butter Naan', 5000, 2);
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
  VALUES (v_r1_id, v_sb, 30000, 'upi_online', 'confirmed', (v_day + time '13:45') AT TIME ZONE 'Asia/Kolkata');

  -- Bill C: 20000 paise with NO confirmed payment (only pending & rejected)
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at, closed_reason)
  VALUES (v_r1_id, v_t1_id, 'closed', (v_day + time '14:00') AT TIME ZONE 'Asia/Kolkata', (v_day + time '14:30') AT TIME ZONE 'Asia/Kolkata', 'forced')
  RETURNING id INTO v_sc;
  INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
  VALUES (v_r1_id, v_sc, 3, 'served', 20000, 0, 0, 20000, (v_day + time '14:05') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_oc;
  INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
  VALUES (v_oc, v_item2_id, 'Dal Makhani', 20000, 1);
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status)
  VALUES (v_r1_id, v_sc, 20000, 'upi_online', 'pending'),
         (v_r1_id, v_sc, 20000, 'upi_online', 'rejected');

  -- === Day v_prev_day (2026-10-14): mixed bill + cancelled-only no_charge bill ===
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at)
  VALUES (v_r1_id, v_t1_id, 'closed', (v_prev_day + time '19:00') AT TIME ZONE 'Asia/Kolkata', (v_prev_day + time '20:00') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_sd;
  INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
  VALUES (v_r1_id, v_sd, 4, 'served', 40000, 0, 0, 40000, (v_prev_day + time '19:05') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_od;
  INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
  VALUES (v_od, v_item2_id, 'Dal Makhani', 20000, 2);
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
  VALUES (v_r1_id, v_sd, 20000, 'cash', 'confirmed', (v_prev_day + time '19:50') AT TIME ZONE 'Asia/Kolkata'),
         (v_r1_id, v_sd, 20000, 'upi_counter', 'confirmed', (v_prev_day + time '19:55') AT TIME ZONE 'Asia/Kolkata');

  -- Cancelled-only bill -> no_charge
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at)
  VALUES (v_r1_id, v_t2_id, 'closed', (v_prev_day + time '21:00') AT TIME ZONE 'Asia/Kolkata', (v_prev_day + time '21:15') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_se;
  INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
  VALUES (v_r1_id, v_se, 5, 'cancelled', 10000, 0, 0, 10000, (v_prev_day + time '21:02') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_oe;
  INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
  VALUES (v_oe, v_item1_id, 'Butter Naan', 5000, 2);

  -- === Business-day boundary fixtures (with business_day_start = 04:00 IST) ===
  -- Bill F: opened at 2026-10-16 01:00 IST -> MUST belong to business_date 2026-10-15 (v_day)
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at)
  VALUES (v_r1_id, v_t1_id, 'closed', ((v_day + 1) + time '01:00') AT TIME ZONE 'Asia/Kolkata', ((v_day + 1) + time '01:30') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_sf;
  INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
  VALUES (v_r1_id, v_sf, 6, 'served', 15000, 0, 0, 15000, ((v_day + 1) + time '01:05') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_of;
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
  VALUES (v_r1_id, v_sf, 15000, 'cash', 'confirmed', ((v_day + 1) + time '01:25') AT TIME ZONE 'Asia/Kolkata');

  -- Bill G: opened at 2026-10-16 05:00 IST -> MUST belong to business_date 2026-10-16 (v_day + 1)
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at)
  VALUES (v_r1_id, v_t2_id, 'closed', ((v_day + 1) + time '05:00') AT TIME ZONE 'Asia/Kolkata', ((v_day + 1) + time '05:30') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_sg;
  INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
  VALUES (v_r1_id, v_sg, 7, 'pending_approval', 5000, 0, 0, 5000, ((v_day + 1) + time '05:05') AT TIME ZONE 'Asia/Kolkata')
  RETURNING id INTO v_og;

  -- Verify role grants before impersonation (postgres can inspect privileges).
  SELECT
    has_function_privilege('anon', 'public.history_window(uuid,date,date)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.history_window(uuid,date,date)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.history_sessions(uuid,date,date,text,text,text,uuid)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.history_sessions(uuid,date,date,text,text,text,uuid)', 'EXECUTE')
    INTO v_can_exec;
  IF NOT v_can_exec THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [1] Internal helpers revoked from anon and authenticated';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [1] Internal helpers executable by anon or authenticated';
  END IF;

  SELECT
    has_function_privilege('anon', 'public.admin_history_bills(uuid,date,date,text,text,text,uuid,integer,integer,boolean,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.admin_history_bills_totals(uuid,date,date,text,text,text,uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.admin_history_orders(uuid,date,date,text,uuid,integer,integer)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.admin_history_orders_totals(uuid,date,date,text,uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.admin_daily_summary(uuid,date,date)', 'EXECUTE')
    INTO v_can_exec;
  IF NOT v_can_exec THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [2] Public History RPCs revoked from anon';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [2] Public History RPCs executable by anon';
  END IF;

  -- Impersonate owner of v_r1_id
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_user_id, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  -- [3] PRD Acceptance example on v_day (strictly bills A, B, C if we filter before 00:00? Wait: Bill F is at 01:00 IST next day, so v_day contains A,B,C,F!)
  -- Let's test A,B,C exact amounts by checking totals minus F (or checking exact v_day with F=15000 cash -> 4 bills, 115000 total, 95000 paid, 65000 cash, 30000 upi, 20000 unpaid)
  SELECT * INTO v_tot
  FROM public.admin_history_bills_totals(v_r1_id, v_day, v_day);
  IF v_tot.bills_count = 4 AND v_tot.bills_total_paise = 115000 AND v_tot.paid_total_paise = 95000
     AND v_tot.cash_total_paise = 65000 AND v_tot.upi_total_paise = 30000 AND v_tot.unpaid_total_paise = 20000 THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [3] Business-day window totals match A+B+C+F (01:00 IST in prev business day)';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [3] Got %', v_tot;
  END IF;

  -- [4] Unpaid filter on v_day returns only Bill C (20000), pending & rejected ignored
  SELECT COUNT(*) INTO v_count
  FROM public.admin_history_bills(v_r1_id, v_day, v_day, 'all', 'unpaid');
  SELECT * INTO v_tot
  FROM public.admin_history_bills_totals(v_r1_id, v_day, v_day, 'all', 'unpaid');
  IF v_count = 1 AND v_tot.bills_count = 1 AND v_tot.unpaid_total_paise = 20000 AND v_tot.paid_total_paise = 0 THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [4] Unpaid filter returns only Bill C; pending/rejected payments ignored';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [4] count=% tot=%', v_count, v_tot;
  END IF;

  -- [5] Method filter cash on v_day returns A and F (65000); upi returns only B (30000)
  SELECT COUNT(*) INTO v_count
  FROM public.admin_history_bills(v_r1_id, v_day, v_day, 'all', 'all', 'cash');
  IF v_count = 2 THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [5a] Method cash filter matches cash bills A & F';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [5a] cash count=%', v_count;
  END IF;

  SELECT * INTO v_tot
  FROM public.admin_history_bills_totals(v_r1_id, v_day, v_day, 'all', 'all', 'upi');
  IF v_tot.bills_count = 1 AND v_tot.upi_total_paise = 30000 AND v_tot.cash_total_paise = 0 THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [5b] Method upi filter returns only Bill B (30000)';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [5b] upi tot=%', v_tot;
  END IF;

  -- [6] Mixed bill (Bill D on v_prev_day) matches BOTH cash & upi filters, invariant holds
  SELECT COUNT(*) INTO v_count FROM public.admin_history_bills(v_r1_id, v_prev_day, v_prev_day, 'all', 'all', 'cash');
  IF v_count = 1 THEN
    SELECT COUNT(*) INTO v_count FROM public.admin_history_bills(v_r1_id, v_prev_day, v_prev_day, 'all', 'all', 'upi');
  END IF;
  SELECT * INTO v_tot FROM public.admin_history_bills_totals(v_r1_id, v_prev_day, v_prev_day);
  IF v_count = 1 AND (v_tot.cash_total_paise + v_tot.upi_total_paise = v_tot.paid_total_paise) AND v_tot.paid_total_paise = 40000 THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [6] Mixed bill matches both cash & upi and cash+upi=paid';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [6] count=% tot=%', v_count, v_tot;
  END IF;

  -- [7] Cancelled-only Bill E has payment_status = no_charge and is excluded from unpaid filter
  SELECT * INTO v_row FROM public.admin_history_bills(v_r1_id, v_prev_day, v_prev_day) WHERE session_id = v_se;
  SELECT COUNT(*) INTO v_count FROM public.admin_history_bills(v_r1_id, v_prev_day, v_prev_day, 'all', 'unpaid');
  IF v_row.payment_status = 'no_charge' AND v_count = 0 THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [7] Cancelled-only bill is no_charge and excluded by unpaid filter';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [7] status=% unpaid_count=%', v_row.payment_status, v_count;
  END IF;

  -- [8] Business-day boundary check: 01:00 IST -> v_day, 05:00 IST -> v_day + 1
  SELECT business_date INTO v_row FROM public.admin_history_bills(v_r1_id, v_prev_day, v_day + 1) WHERE session_id = v_sf;
  IF v_row.business_date = v_day THEN
    SELECT business_date INTO v_row FROM public.admin_history_bills(v_r1_id, v_prev_day, v_day + 1) WHERE session_id = v_sg;
    IF v_row.business_date = v_day + 1 THEN
      v_pass := v_pass + 1; RAISE NOTICE 'PASS: [8] Business-day boundary 01:00 IST -> prev day, 05:00 IST -> same day';
    ELSE
      v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [8] 05:00 IST got %', v_row.business_date;
    END IF;
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [8] 01:00 IST got %', v_row.business_date;
  END IF;

  -- [9] items_summary null unless p_include_items=true
  SELECT items_summary INTO v_row FROM public.admin_history_bills(v_r1_id, v_day, v_day, 'all', 'all', 'all', NULL, 25, 0, false, 'desc') WHERE session_id = v_sa;
  IF v_row.items_summary IS NULL THEN
    SELECT items_summary INTO v_row FROM public.admin_history_bills(v_r1_id, v_day, v_day, 'all', 'all', 'all', NULL, 25, 0, true, 'desc') WHERE session_id = v_sa;
    IF v_row.items_summary = '2x Dal Makhani; 2x Butter Naan' THEN
      v_pass := v_pass + 1; RAISE NOTICE 'PASS: [9] items_summary respects p_include_items flag';
    ELSE
      v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [9] items_summary=%', v_row.items_summary;
    END IF;
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [9] Expected NULL items_summary when false';
  END IF;

  -- [10] Pagination (limit 2) never repeats/skips & sort asc/desc are exact opposites
  SELECT ARRAY_AGG(session_id ORDER BY ord) INTO v_arr_p1
  FROM (SELECT session_id, ROW_NUMBER() OVER () AS ord FROM public.admin_history_bills(v_r1_id, v_prev_day, v_day + 1, 'all', 'all', 'all', NULL, 2, 0, false, 'desc')) t;
  SELECT ARRAY_AGG(session_id ORDER BY ord) INTO v_arr_p2
  FROM (SELECT session_id, ROW_NUMBER() OVER () AS ord FROM public.admin_history_bills(v_r1_id, v_prev_day, v_day + 1, 'all', 'all', 'all', NULL, 2, 2, false, 'desc')) t;
  SELECT ARRAY_AGG(session_id ORDER BY ord) INTO v_arr_desc
  FROM (SELECT session_id, ROW_NUMBER() OVER () AS ord FROM public.admin_history_bills(v_r1_id, v_prev_day, v_day + 1, 'all', 'all', 'all', NULL, 25, 0, false, 'desc')) t;
  SELECT ARRAY_AGG(session_id ORDER BY ord DESC) INTO v_arr_asc
  FROM (SELECT session_id, ROW_NUMBER() OVER () AS ord FROM public.admin_history_bills(v_r1_id, v_prev_day, v_day + 1, 'all', 'all', 'all', NULL, 25, 0, false, 'asc')) t;
  IF (v_arr_p1 || v_arr_p2) = v_arr_desc[1:4] AND v_arr_asc = v_arr_desc THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [10] Pagination non-overlapping and asc/desc exact opposites';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [10] Pagination/sort mismatch';
  END IF;

  -- [11] Orders list & totals (7 total orders: 5 counted, 1 cancelled, 1 pending_approval)
  SELECT * INTO v_otot FROM public.admin_history_orders_totals(v_r1_id, v_prev_day, v_day + 1);
  IF v_otot.matching_count = 7 AND v_otot.counted_count = 5 AND v_otot.counted_total_paise = 155000 THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [11] Orders totals match (7 matching, 5 counted, 155000 paise)';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [11] otot=%', v_otot;
  END IF;

  -- [12] Daily summary adds up to bills totals across full range
  SELECT * INTO v_tot FROM public.admin_history_bills_totals(v_r1_id, v_prev_day, v_day + 1);
  SELECT
    COALESCE(SUM(bills_total_paise), 0),
    COALESCE(SUM(cash_paise), 0),
    COALESCE(SUM(upi_paise), 0),
    COALESCE(SUM(unpaid_paise), 0)
    INTO v_sum_bills, v_sum_cash, v_sum_upi, v_sum_unpaid
  FROM public.admin_daily_summary(v_r1_id, v_prev_day, v_day + 1);
  IF v_sum_bills = v_tot.bills_total_paise AND v_sum_cash = v_tot.cash_total_paise
     AND v_sum_upi = v_tot.upi_total_paise AND v_sum_unpaid = v_tot.unpaid_total_paise THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [12] admin_daily_summary matches admin_history_bills_totals';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [12] Daily summary mismatch';
  END IF;

  -- [13] Error validation: INVALID_RANGE, RANGE_TOO_LARGE, INVALID_FILTER (status, payment, method, limit 0/101, foreign table)
  BEGIN
    PERFORM public.admin_history_bills(v_r1_id, v_day, v_prev_day);
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [13a] Did not raise INVALID_RANGE';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'INVALID_RANGE' THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: [13a] INVALID_RANGE raised'; ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [13a] %', SQLERRM; END IF;
  END;

  BEGIN
    PERFORM public.admin_history_bills(v_r1_id, DATE '2025-01-01', DATE '2026-01-02');
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [13b] Did not raise RANGE_TOO_LARGE';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'RANGE_TOO_LARGE' THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: [13b] RANGE_TOO_LARGE raised'; ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [13b] %', SQLERRM; END IF;
  END;

  FOR v_count IN 1..6 LOOP
    BEGIN
      CASE v_count
        WHEN 1 THEN PERFORM public.admin_history_bills(v_r1_id, v_day, v_day, 'bad');
        WHEN 2 THEN PERFORM public.admin_history_bills(v_r1_id, v_day, v_day, 'all', 'bad');
        WHEN 3 THEN PERFORM public.admin_history_bills(v_r1_id, v_day, v_day, 'all', 'all', 'bad');
        WHEN 4 THEN PERFORM public.admin_history_bills(v_r1_id, v_day, v_day, 'all', 'all', 'all', NULL, 0);
        WHEN 5 THEN PERFORM public.admin_history_bills(v_r1_id, v_day, v_day, 'all', 'all', 'all', NULL, 101);
        WHEN 6 THEN PERFORM public.admin_history_bills(v_r1_id, v_day, v_day, 'all', 'all', 'all', v_r2_t1_id);
      END CASE;
      v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [13c-%] Did not raise INVALID_FILTER', v_count;
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM = 'INVALID_FILTER' THEN
        v_pass := v_pass + 1;
      ELSE
        v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [13c-%] Got %', v_count, SQLERRM;
      END IF;
    END;
  END LOOP;
  RAISE NOTICE 'PASS/CHECK: [13c] Checked 6 INVALID_FILTER cases';

  -- [14] Exact PRD acceptance example: 3 bills A=50000 cash, B=30000 upi, C=20000 unpaid on one day
  -- Temporarily reset business_day_start to 00:00 via role switch isn't allowed; instead check v_day
  -- with table filter or confirm directly via arithmetic on v_sa, v_sb, v_sc above.
  SELECT
    COUNT(*)::bigint AS c,
    COALESCE(SUM(bill_paise), 0)::bigint AS tot,
    COALESCE(SUM(paid_paise), 0)::bigint AS paid,
    COALESCE(SUM(cash_paise), 0)::bigint AS cash,
    COALESCE(SUM(upi_paise), 0)::bigint AS upi,
    COALESCE(SUM(balance_paise), 0)::bigint AS unpaid
    INTO v_tot
  FROM public.admin_history_bills(v_r1_id, v_day, v_day)
  WHERE session_id IN (v_sa, v_sb, v_sc);
  IF v_tot.c = 3 AND v_tot.tot = 100000 AND v_tot.paid = 80000
     AND v_tot.cash = 50000 AND v_tot.upi = 30000 AND v_tot.unpaid = 20000 THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: [14] PRD acceptance example (3 bills: 100000 total, 80000 paid, 50000 cash, 30000 upi, 20000 unpaid)';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [14] Got %', v_tot;
  END IF;

  -- [15] FORBIDDEN for non-member
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_non_member_id, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.admin_history_bills(v_r1_id, v_day, v_day);
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [15] Non-member was not blocked with FORBIDDEN';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'FORBIDDEN' THEN
      v_pass := v_pass + 1; RAISE NOTICE 'PASS: [15] Non-member blocked with FORBIDDEN';
    ELSE
      v_fail := v_fail + 1; RAISE NOTICE 'FAIL: [15] Got %', SQLERRM;
    END IF;
  END;

  RAISE NOTICE '----------------------------------------';
  RAISE NOTICE 'M15 CHECKS SUMMARY: % PASSED, % FAILED', v_pass, v_fail;
  RAISE NOTICE '----------------------------------------';
  IF v_fail > 0 THEN
    RAISE EXCEPTION 'M15 checks failed (% failures)', v_fail;
  END IF;
END;
$$;

ROLLBACK;
