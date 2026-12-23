-- =============================================================================
-- ScanDhaba Migration 009: Fixed-Window Rate Limits
-- Run order: 9 (after 001-005, 007, 008; 006 is the manual admin link example)
-- Role: postgres (Supabase SQL Editor)
--
-- Table rate_limits has RLS enabled with NO policies and all privileges revoked
-- from PUBLIC, anon, and authenticated. Only service_role (via check_rate_limit)
-- and postgres can use it.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket_key text NOT NULL,
  window_start timestamptz NOT NULL,
  hit_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket_key, window_start)
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.rate_limits TO service_role;

-- -----------------------------------------------------------------------------
-- check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
-- Atomic fixed-window counter.
-- Returns JSON: { allowed, remaining, retry_after_seconds }
-- Errors: INVALID_INPUT
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_window_start timestamptz;
  v_window_end timestamptz;
  v_hit_count integer;
  v_retry_after integer;
BEGIN
  IF p_key IS NULL
     OR char_length(p_key) < 1
     OR char_length(p_key) > 200
     OR p_limit IS NULL
     OR p_limit < 1
     OR p_limit > 100000
     OR p_window_seconds IS NULL
     OR p_window_seconds < 1
     OR p_window_seconds > 86400 THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;

  v_window_start := to_timestamp(
    floor(extract(epoch FROM v_now) / p_window_seconds) * p_window_seconds
  );
  v_window_end := v_window_start + make_interval(secs => p_window_seconds);

  INSERT INTO public.rate_limits (bucket_key, window_start, hit_count)
  VALUES (p_key, v_window_start, 1)
  ON CONFLICT (bucket_key, window_start)
  DO UPDATE SET hit_count = public.rate_limits.hit_count + 1
  RETURNING hit_count INTO v_hit_count;

  -- Cheap housekeeping: ~1 in 200 calls prunes buckets older than 1 day.
  IF random() < 0.005 THEN
    DELETE FROM public.rate_limits
    WHERE window_start < v_now - interval '1 day';
  END IF;

  v_retry_after := GREATEST(
    CEIL(extract(epoch FROM (v_window_end - v_now)))::integer,
    1
  );

  RETURN jsonb_build_object(
    'allowed', v_hit_count <= p_limit,
    'remaining', GREATEST(p_limit - v_hit_count, 0),
    'retry_after_seconds', v_retry_after
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO service_role;
