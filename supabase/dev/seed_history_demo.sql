-- =============================================================================
-- ScanDhaba DEVELOPMENT SEED: History Demo Data (~30 closed sessions, 10 days)
-- WARNING: NEVER RUN IN PRODUCTION. DEVELOPMENT ONLY.
--
-- Refuses to run unless restaurant slug 'demo-dhaba' exists. Touches NO other
-- restaurant. Inserts CLOSED sessions only (never violates one-open-session).
-- Marks every inserted session with customer_name = 'HISTORY_DEMO' so it is
-- safe to re-run (cleans previous HISTORY_DEMO rows first) and easy to remove
-- via supabase/dev/seed_history_demo_cleanup.sql.
--
-- ACCEPTANCE DAY:
--   Business day = (today in IST) - 2 days, between 12:00 and 15:00 IST.
--   Contains EXACTLY three bills with tax=0 and service=0:
--     Bill A: ₹500 (50000 paise) paid in cash
--     Bill B: ₹300 (30000 paise) paid by UPI (upi_online)
--     Bill C: ₹200 (20000 paise) unpaid (closed reason = 'forced')
--   Filtering that single day in /admin/history MUST show:
--     Bills: 3 | Bills total: ₹1,000 | Paid: ₹800 | Cash: ₹500 | UPI: ₹300 | Unpaid: ₹200
-- =============================================================================

DO $$
DECLARE
  v_demo_id uuid;
  v_tables uuid[];
  v_items record;
  v_item_ids uuid[];
  v_item_names text[];
  v_item_prices integer[];
  v_next_order_no integer;
  v_today_ist date;
  v_accept_day date;
  v_bds time;

  v_day date;
  v_d_offset integer;
  v_j integer;
  v_sess_id uuid;
  v_ord_id uuid;
  v_table_id uuid;
  v_opened_at timestamptz;
  v_closed_at timestamptz;
  v_item_idx integer;
  v_sub integer;
  v_tax integer;
  v_total integer;
  v_half integer;
  v_created integer := 0;
BEGIN
  SELECT id INTO v_demo_id FROM public.restaurants WHERE slug = 'demo-dhaba';
  IF v_demo_id IS NULL THEN
    RAISE EXCEPTION 'Refusing to run: demo-dhaba restaurant not found.';
  END IF;

  -- Clean up any previous HISTORY_DEMO rows for demo-dhaba only (idempotent).
  DELETE FROM public.payments
  WHERE restaurant_id = v_demo_id
    AND session_id IN (
      SELECT id FROM public.table_sessions
      WHERE restaurant_id = v_demo_id AND customer_name = 'HISTORY_DEMO'
    );

  DELETE FROM public.orders
  WHERE restaurant_id = v_demo_id
    AND session_id IN (
      SELECT id FROM public.table_sessions
      WHERE restaurant_id = v_demo_id AND customer_name = 'HISTORY_DEMO'
    );

  DELETE FROM public.table_sessions
  WHERE restaurant_id = v_demo_id
    AND customer_name = 'HISTORY_DEMO';

  SELECT ARRAY_AGG(id ORDER BY sort_order, label)
    INTO v_tables
  FROM public.restaurant_tables
  WHERE restaurant_id = v_demo_id;

  IF v_tables IS NULL OR array_length(v_tables, 1) = 0 THEN
    RAISE EXCEPTION 'No tables found for demo-dhaba.';
  END IF;

  SELECT
    ARRAY_AGG(id ORDER BY sort_order, name),
    ARRAY_AGG(name ORDER BY sort_order, name),
    ARRAY_AGG(price_paise ORDER BY sort_order, name)
    INTO v_item_ids, v_item_names, v_item_prices
  FROM public.menu_items
  WHERE restaurant_id = v_demo_id
    AND is_archived = false;

  IF v_item_ids IS NULL OR array_length(v_item_ids, 1) < 2 THEN
    RAISE EXCEPTION 'Need at least 2 menu items for demo-dhaba.';
  END IF;

  SELECT COALESCE(MAX(order_no), 0) + 1
    INTO v_next_order_no
  FROM public.orders
  WHERE restaurant_id = v_demo_id;

  SELECT COALESCE(rp.business_day_start, time '00:00')
    INTO v_bds
  FROM public.restaurant_profile rp
  WHERE rp.restaurant_id = v_demo_id;
  v_bds := COALESCE(v_bds, time '00:00');

  v_today_ist := ((now() AT TIME ZONE 'Asia/Kolkata') - v_bds::interval)::date;
  v_accept_day := v_today_ist - 2;

  -- 1. ACCEPTANCE DAY (today - 2 business days, 12:00 to 15:00 IST, tax=0, service=0)
  -- Bill A: 50000 paise cash
  v_opened_at := (v_accept_day + time '12:05') AT TIME ZONE 'Asia/Kolkata';
  v_closed_at := (v_accept_day + time '12:45') AT TIME ZONE 'Asia/Kolkata';
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at, customer_name)
  VALUES (v_demo_id, v_tables[1], 'closed', v_opened_at, v_closed_at, 'HISTORY_DEMO')
  RETURNING id INTO v_sess_id;
  INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
  VALUES (v_demo_id, v_sess_id, v_next_order_no, 'served', 50000, 0, 0, 50000, v_opened_at + interval '2 minutes')
  RETURNING id INTO v_ord_id;
  INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
  VALUES (v_ord_id, v_item_ids[1], v_item_names[1], 25000, 2);
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
  VALUES (v_demo_id, v_sess_id, 50000, 'cash', 'confirmed', v_closed_at - interval '2 minutes');
  v_next_order_no := v_next_order_no + 1;
  v_created := v_created + 1;

  -- Bill B: 30000 paise UPI
  v_opened_at := (v_accept_day + time '13:10') AT TIME ZONE 'Asia/Kolkata';
  v_closed_at := (v_accept_day + time '13:50') AT TIME ZONE 'Asia/Kolkata';
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at, customer_name)
  VALUES (v_demo_id, v_tables[LEAST(2, array_length(v_tables, 1))], 'closed', v_opened_at, v_closed_at, 'HISTORY_DEMO')
  RETURNING id INTO v_sess_id;
  INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
  VALUES (v_demo_id, v_sess_id, v_next_order_no, 'served', 30000, 0, 0, 30000, v_opened_at + interval '2 minutes')
  RETURNING id INTO v_ord_id;
  INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
  VALUES (v_ord_id, v_item_ids[2], v_item_names[2], 30000, 1);
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
  VALUES (v_demo_id, v_sess_id, 30000, 'upi_online', 'confirmed', v_closed_at - interval '2 minutes');
  v_next_order_no := v_next_order_no + 1;
  v_created := v_created + 1;

  -- Bill C: 20000 paise unpaid
  v_opened_at := (v_accept_day + time '14:15') AT TIME ZONE 'Asia/Kolkata';
  v_closed_at := (v_accept_day + time '14:55') AT TIME ZONE 'Asia/Kolkata';
  INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at, closed_reason, customer_name)
  VALUES (v_demo_id, v_tables[LEAST(3, array_length(v_tables, 1))], 'closed', v_opened_at, v_closed_at, 'forced', 'HISTORY_DEMO')
  RETURNING id INTO v_sess_id;
  INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
  VALUES (v_demo_id, v_sess_id, v_next_order_no, 'served', 20000, 0, 0, 20000, v_opened_at + interval '2 minutes')
  RETURNING id INTO v_ord_id;
  INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
  VALUES (v_ord_id, v_item_ids[1], v_item_names[1], 20000, 1);
  v_next_order_no := v_next_order_no + 1;
  v_created := v_created + 1;

  -- 2. Other days over last 10 days (skipping ACCEPTANCE DAY offset = 2)
  FOR v_d_offset IN 0..9 LOOP
    IF v_d_offset = 2 THEN
      CONTINUE;
    END IF;
    v_day := v_today_ist - v_d_offset;

    FOR v_j IN 1..3 LOOP
      v_table_id := v_tables[((v_d_offset + v_j) % array_length(v_tables, 1)) + 1];
      v_item_idx := ((v_d_offset + v_j) % array_length(v_item_ids, 1)) + 1;

      -- Include a few late-night sessions (00:30 - 03:15 IST) on selected days
      IF v_j = 3 AND v_d_offset IN (1, 4, 7) THEN
        v_opened_at := ((v_day + 1) + make_time(v_d_offset % 3, 25, 0)) AT TIME ZONE 'Asia/Kolkata';
      ELSE
        v_opened_at := (v_day + make_time(12 + v_j * 3, (v_d_offset * 7) % 50, 0)) AT TIME ZONE 'Asia/Kolkata';
      END IF;
      v_closed_at := v_opened_at + interval '42 minutes';

      v_sub := v_item_prices[v_item_idx] * (1 + ((v_d_offset + v_j) % 2));
      v_tax := round(v_sub * 0.05)::integer;
      v_total := v_sub + v_tax;

      INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at, closed_reason, customer_name)
      VALUES (
        v_demo_id,
        v_table_id,
        'closed',
        v_opened_at,
        v_closed_at,
        CASE WHEN (v_d_offset = 5 AND v_j = 3) THEN 'forced' ELSE NULL END,
        'HISTORY_DEMO'
      )
      RETURNING id INTO v_sess_id;

      -- Cancelled-only bill on offset 6, slot 3
      IF v_d_offset = 6 AND v_j = 3 THEN
        INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
        VALUES (v_demo_id, v_sess_id, v_next_order_no, 'cancelled', v_sub, v_tax, 0, v_total, v_opened_at + interval '2 minutes')
        RETURNING id INTO v_ord_id;
        INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
        VALUES (v_ord_id, v_item_ids[v_item_idx], v_item_names[v_item_idx], v_item_prices[v_item_idx], 1 + ((v_d_offset + v_j) % 2));
        v_next_order_no := v_next_order_no + 1;
        v_created := v_created + 1;
        CONTINUE;
      END IF;

      INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
      VALUES (v_demo_id, v_sess_id, v_next_order_no, 'served', v_sub, v_tax, 0, v_total, v_opened_at + interval '2 minutes')
      RETURNING id INTO v_ord_id;
      INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
      VALUES (v_ord_id, v_item_ids[v_item_idx], v_item_names[v_item_idx], v_item_prices[v_item_idx], 1 + ((v_d_offset + v_j) % 2));
      v_next_order_no := v_next_order_no + 1;

      -- Payment mix
      IF v_d_offset = 5 AND v_j = 3 THEN
        -- Unpaid (forced close)
        NULL;
      ELSIF v_d_offset = 3 AND v_j = 2 THEN
        -- Part paid
        v_half := v_total / 2;
        INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
        VALUES (v_demo_id, v_sess_id, v_half, 'cash', 'confirmed', v_closed_at - interval '3 minutes');
      ELSIF (v_d_offset + v_j) % 4 = 0 THEN
        -- Mixed (cash + upi_counter)
        v_half := v_total / 2;
        INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
        VALUES
          (v_demo_id, v_sess_id, v_half, 'cash', 'confirmed', v_closed_at - interval '4 minutes'),
          (v_demo_id, v_sess_id, v_total - v_half, 'upi_counter', 'confirmed', v_closed_at - interval '2 minutes');
      ELSIF (v_d_offset + v_j) % 3 = 0 THEN
        -- UPI counter
        INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
        VALUES (v_demo_id, v_sess_id, v_total, 'upi_counter', 'confirmed', v_closed_at - interval '2 minutes');
      ELSIF (v_d_offset + v_j) % 3 = 1 THEN
        -- UPI online
        INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
        VALUES (v_demo_id, v_sess_id, v_total, 'upi_online', 'confirmed', v_closed_at - interval '2 minutes');
      ELSE
        -- Cash
        INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
        VALUES (v_demo_id, v_sess_id, v_total, 'cash', 'confirmed', v_closed_at - interval '2 minutes');
      END IF;

      v_created := v_created + 1;
    END LOOP;
  END LOOP;

  RAISE NOTICE 'HISTORY_DEMO seed complete: % closed sessions created for demo-dhaba. ACCEPTANCE DAY = %', v_created, v_accept_day;
END;
$$;
