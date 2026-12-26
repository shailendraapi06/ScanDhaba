-- =============================================================================
-- ScanDhaba DEVELOPMENT CLEANUP: History Performance Seed
-- WARNING: NEVER RUN IN PRODUCTION. DEVELOPMENT ONLY.
--
-- Deletes ONLY sessions marked customer_name = 'HISTORY_PERF' for 'demo-dhaba',
-- in strict FK order: payments -> orders (order_items cascade) -> table_sessions.
-- =============================================================================

DO $$
DECLARE
  v_demo_id uuid;
  v_deleted integer;
BEGIN
  SELECT id INTO v_demo_id FROM public.restaurants WHERE slug = 'demo-dhaba';
  IF v_demo_id IS NULL THEN
    RAISE EXCEPTION 'Refusing to run: demo-dhaba restaurant not found.';
  END IF;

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

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RAISE NOTICE 'HISTORY_PERF cleanup complete: % sessions removed from demo-dhaba.', v_deleted;
END;
$$;
