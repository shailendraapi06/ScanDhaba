-- =============================================================================
-- ScanDhaba DEVELOPMENT PERFORMANCE SEED: ~5,000 closed sessions over 120 days
-- WARNING: NEVER RUN IN PRODUCTION. FOR LOCAL/DEV SPEED TESTING ONLY.
--
-- Refuses to run unless restaurant slug 'demo-dhaba' exists. Marks every row
-- with customer_name = 'HISTORY_PERF'. Safe to re-run (cleans previous rows).
-- Bill numbers are assigned automatically by trg_table_sessions_assign_bill_no.
-- Remove afterwards with supabase/dev/seed_history_perf_cleanup.sql.
-- =============================================================================

DO $$
DECLARE
  v_demo_id uuid;
  v_tables uuid[];
  v_item_ids uuid[];
  v_item_names text[];
  v_item_prices integer[];
  v_base_order_no integer;
  v_table_count integer;
  v_item_count integer;
BEGIN
  SELECT id INTO v_demo_id FROM public.restaurants WHERE slug = 'demo-dhaba';
  IF v_demo_id IS NULL THEN
    RAISE EXCEPTION 'Refusing to run: demo-dhaba restaurant not found.';
  END IF;

  -- Clean up any prior HISTORY_PERF rows for demo-dhaba.
  DELETE FROM public.payments
  WHERE restaurant_id = v_demo_id
    AND session_id IN (
      SELECT id FROM public.table_sessions
      WHERE restaurant_id = v_demo_id AND customer_name = 'HISTORY_PERF'
    );

  DELETE FROM public.orders
  WHERE restaurant_id = v_demo_id
    AND session_id IN (
      SELECT id FROM public.table_sessions
      WHERE restaurant_id = v_demo_id AND customer_name = 'HISTORY_PERF'
    );

  DELETE FROM public.table_sessions
  WHERE restaurant_id = v_demo_id
    AND customer_name = 'HISTORY_PERF';

  SELECT ARRAY_AGG(id ORDER BY sort_order, label) INTO v_tables
  FROM public.restaurant_tables WHERE restaurant_id = v_demo_id;

  SELECT
    ARRAY_AGG(id ORDER BY sort_order, name),
    ARRAY_AGG(name ORDER BY sort_order, name),
    ARRAY_AGG(price_paise ORDER BY sort_order, name)
    INTO v_item_ids, v_item_names, v_item_prices
  FROM public.menu_items WHERE restaurant_id = v_demo_id AND is_archived = false;

  v_table_count := COALESCE(array_length(v_tables, 1), 0);
  v_item_count := COALESCE(array_length(v_item_ids, 1), 0);
  IF v_table_count = 0 OR v_item_count = 0 THEN
    RAISE EXCEPTION 'demo-dhaba needs at least 1 table and 1 menu item.';
  END IF;

  SELECT COALESCE(MAX(order_no), 0) INTO v_base_order_no
  FROM public.orders WHERE restaurant_id = v_demo_id;

  -- Bulk insert 5000 closed sessions across the last 120 days.
  WITH gen AS (
    SELECT
      g,
      v_tables[((g - 1) % v_table_count) + 1] AS table_id,
      (now() - make_interval(days => ((g - 1) % 120)) - make_interval(mins => ((g * 7) % 720))) AS opened_at
    FROM generate_series(1, 5000) AS g
  ),
  ins_sessions AS (
    INSERT INTO public.table_sessions (restaurant_id, table_id, status, opened_at, closed_at, customer_name)
    SELECT v_demo_id, table_id, 'closed', opened_at, opened_at + interval '40 minutes', 'HISTORY_PERF'
    FROM gen
    RETURNING id, opened_at
  ),
  numbered_sessions AS (
    SELECT id AS session_id, opened_at, ROW_NUMBER() OVER (ORDER BY opened_at, id) AS rn
    FROM ins_sessions
  ),
  ins_orders AS (
    INSERT INTO public.orders (restaurant_id, session_id, order_no, status, subtotal_paise, tax_paise, service_paise, total_paise, created_at)
    SELECT
      v_demo_id,
      ns.session_id,
      v_base_order_no + ns.rn::integer,
      'served',
      v_item_prices[((ns.rn - 1) % v_item_count) + 1] * 2,
      round(v_item_prices[((ns.rn - 1) % v_item_count) + 1] * 2 * 0.05)::integer,
      0,
      (v_item_prices[((ns.rn - 1) % v_item_count) + 1] * 2) + round(v_item_prices[((ns.rn - 1) % v_item_count) + 1] * 2 * 0.05)::integer,
      ns.opened_at + interval '2 minutes'
    FROM numbered_sessions ns
    RETURNING id AS order_id, session_id, total_paise, created_at
  ),
  ins_items AS (
    INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, unit_price_paise, quantity)
    SELECT
      io.order_id,
      v_item_ids[((ROW_NUMBER() OVER (ORDER BY io.order_id) - 1) % v_item_count) + 1],
      v_item_names[((ROW_NUMBER() OVER (ORDER BY io.order_id) - 1) % v_item_count) + 1],
      v_item_prices[((ROW_NUMBER() OVER (ORDER BY io.order_id) - 1) % v_item_count) + 1],
      2
    FROM ins_orders io
  )
  INSERT INTO public.payments (restaurant_id, session_id, amount_paise, method, status, confirmed_at)
  SELECT
    v_demo_id,
    io.session_id,
    io.total_paise,
    CASE WHEN (ROW_NUMBER() OVER (ORDER BY io.order_id)) % 2 = 0 THEN 'cash' ELSE 'upi_online' END,
    'confirmed',
    io.created_at + interval '35 minutes'
  FROM ins_orders io;

  RAISE NOTICE 'HISTORY_PERF seed complete: 5000 closed sessions inserted for demo-dhaba.';
END;
$$;
