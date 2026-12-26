-- =============================================================================
-- ScanDhaba Verification Checks: M12 Restaurant Profile & Gallery (Migration 010)
-- Paste into Supabase SQL Editor AFTER running 010_restaurant_profile.sql.
-- Wrapped in BEGIN ... ROLLBACK so no test data is saved.
-- Check the Messages tab for PASS/FAIL lines and final summary.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_pass integer := 0;
  v_fail integer := 0;
  v_new_rid uuid;
  v_demo_id uuid;
  v_cafe_id uuid;
  v_demo_user uuid;
  v_cafe_gallery_id uuid;
  v_profile public.restaurant_profile%ROWTYPE;
  v_count integer;
  v_i integer;
  v_blocked boolean;
  v_err text;
BEGIN
  SELECT id INTO v_demo_id FROM public.restaurants WHERE slug = 'demo-dhaba';
  SELECT id INTO v_cafe_id FROM public.restaurants WHERE slug = 'test-cafe';

  IF v_demo_id IS NULL OR v_cafe_id IS NULL THEN
    RAISE EXCEPTION 'PRECONDITION FAILED: demo-dhaba and test-cafe must exist (from 005_seed_demo.sql).';
  END IF;

  -- 1. Backfill: every existing restaurant has a profile row.
  SELECT COUNT(*)::integer INTO v_count
  FROM public.restaurants r
  LEFT JOIN public.restaurant_profile rp ON rp.restaurant_id = r.id
  WHERE rp.restaurant_id IS NULL;

  IF v_count = 0 THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: 1 all existing restaurants have a restaurant_profile row';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 1 found % restaurants missing a profile row', v_count;
  END IF;

  -- 2. Trigger auto-creates profile row with defaults for a newly inserted restaurant.
  INSERT INTO public.restaurants (name, slug)
  VALUES ('M12 Temp Test', 'm12-temp-' || substr(gen_random_uuid()::text, 1, 8))
  RETURNING id INTO v_new_rid;

  SELECT * INTO v_profile FROM public.restaurant_profile WHERE restaurant_id = v_new_rid;
  IF FOUND
     AND v_profile.bill_prefix = 'SD'
     AND v_profile.tax_label = 'Tax'
     AND v_profile.business_day_start = '00:00'::time
     AND v_profile.public_menu_enabled = true
     AND v_profile.public_menu_show_prices = true
     AND v_profile.public_menu_hide_unavailable = false
     AND v_profile.landing_enabled = true
     AND v_profile.show_gst_split = false THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: 2 auto-created profile row has expected defaults';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 2 profile row missing or defaults mismatch';
  END IF;

  -- 3. Constraint refusals on restaurant_profile.
  -- 3a. http:// map_url
  v_blocked := false;
  BEGIN
    UPDATE public.restaurant_profile SET map_url = 'http://maps.google.com/?q=1' WHERE restaurant_id = v_new_rid;
  EXCEPTION WHEN check_violation THEN v_blocked := true;
  END;
  IF v_blocked THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: 3a http:// map_url rejected';
  ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 3a http:// map_url was allowed'; END IF;

  -- 3b. Bad GSTIN
  v_blocked := false;
  BEGIN
    UPDATE public.restaurant_profile SET gstin = 'INVALIDGSTIN123' WHERE restaurant_id = v_new_rid;
  EXCEPTION WHEN check_violation THEN v_blocked := true;
  END;
  IF v_blocked THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: 3b invalid GSTIN rejected';
  ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 3b invalid GSTIN was allowed'; END IF;

  -- 3c. 13 features
  v_blocked := false;
  BEGIN
    UPDATE public.restaurant_profile
    SET features = ARRAY['1','2','3','4','5','6','7','8','9','10','11','12','13']
    WHERE restaurant_id = v_new_rid;
  EXCEPTION WHEN check_violation THEN v_blocked := true;
  END;
  IF v_blocked THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: 3c 13 features rejected';
  ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 3c 13 features was allowed'; END IF;

  -- 3d. Lowercase bill_prefix
  v_blocked := false;
  BEGIN
    UPDATE public.restaurant_profile SET bill_prefix = 'sd' WHERE restaurant_id = v_new_rid;
  EXCEPTION WHEN check_violation THEN v_blocked := true;
  END;
  IF v_blocked THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: 3d lowercase bill_prefix rejected';
  ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 3d lowercase bill_prefix was allowed'; END IF;

  -- 3e. 7-char bill_prefix
  v_blocked := false;
  BEGIN
    UPDATE public.restaurant_profile SET bill_prefix = 'ABCDEFG' WHERE restaurant_id = v_new_rid;
  EXCEPTION WHEN check_violation THEN v_blocked := true;
  END;
  IF v_blocked THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: 3e 7-char bill_prefix rejected';
  ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 3e 7-char bill_prefix was allowed'; END IF;

  -- 3f. WhatsApp with letters
  v_blocked := false;
  BEGIN
    UPDATE public.restaurant_profile SET whatsapp = '91abc6543210' WHERE restaurant_id = v_new_rid;
  EXCEPTION WHEN check_violation THEN v_blocked := true;
  END;
  IF v_blocked THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: 3f whatsapp with letters rejected';
  ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 3f whatsapp with letters was allowed'; END IF;

  -- 3g. FSSAI with 13 digits
  v_blocked := false;
  BEGIN
    UPDATE public.restaurant_profile SET fssai = '1234567890123' WHERE restaurant_id = v_new_rid;
  EXCEPTION WHEN check_violation THEN v_blocked := true;
  END;
  IF v_blocked THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: 3g 13-digit fssai rejected';
  ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 3g 13-digit fssai was allowed'; END IF;

  -- 3h. tax_label other than Tax/GST
  v_blocked := false;
  BEGIN
    UPDATE public.restaurant_profile SET tax_label = 'VAT' WHERE restaurant_id = v_new_rid;
  EXCEPTION WHEN check_violation THEN v_blocked := true;
  END;
  IF v_blocked THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: 3h tax_label VAT rejected';
  ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 3h tax_label VAT was allowed'; END IF;

  -- 3i. Non-object timings JSON
  v_blocked := false;
  BEGIN
    UPDATE public.restaurant_profile SET timings = '[]'::jsonb WHERE restaurant_id = v_new_rid;
  EXCEPTION WHEN check_violation THEN v_blocked := true;
  END;
  IF v_blocked THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: 3i non-object timings rejected';
  ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 3i non-object timings was allowed'; END IF;

  -- 4. Gallery max 10 photos trigger raises GALLERY_FULL on 11th photo.
  FOR v_i IN 1..10 LOOP
    INSERT INTO public.restaurant_gallery (restaurant_id, image_url, sort_order)
    VALUES (v_new_rid, 'https://example.supabase.co/storage/v1/object/public/menu-images/x/gallery/' || v_i || '.webp', v_i);
  END LOOP;

  v_blocked := false;
  BEGIN
    INSERT INTO public.restaurant_gallery (restaurant_id, image_url, sort_order)
    VALUES (v_new_rid, 'https://example.supabase.co/storage/v1/object/public/menu-images/x/gallery/11.webp', 11);
  EXCEPTION WHEN OTHERS THEN
    v_err := SQLERRM;
    v_blocked := (v_err LIKE '%GALLERY_FULL%');
  END;
  IF v_blocked THEN v_pass := v_pass + 1; RAISE NOTICE 'PASS: 4 11th gallery photo raises GALLERY_FULL';
  ELSE v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 4 got %', COALESCE(v_err, 'no error'); END IF;

  -- 5. anon has NO table privileges on either table.
  IF NOT has_table_privilege('anon', 'public.restaurant_profile', 'SELECT')
     AND NOT has_table_privilege('anon', 'public.restaurant_gallery', 'SELECT') THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: 5 anon has no SELECT on profile or gallery';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 5 anon has unexpected privilege';
  END IF;

  -- 6. authenticated cannot INSERT or DELETE restaurant_profile rows.
  IF NOT has_table_privilege('authenticated', 'public.restaurant_profile', 'INSERT')
     AND NOT has_table_privilege('authenticated', 'public.restaurant_profile', 'DELETE') THEN
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: 6 authenticated has no INSERT/DELETE on restaurant_profile';
  ELSE
    v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 6 authenticated has unexpected INSERT/DELETE on restaurant_profile';
  END IF;

  -- Seed a gallery row on test-cafe to verify tenant isolation.
  INSERT INTO public.restaurant_gallery (restaurant_id, image_url, sort_order)
  VALUES (v_cafe_id, 'https://example.supabase.co/storage/v1/object/public/menu-images/cafe/gallery/1.webp', 0)
  RETURNING id INTO v_cafe_gallery_id;

  -- 7. Impersonate a demo-dhaba member and test RLS isolation vs test-cafe.
  SELECT user_id INTO v_demo_user
  FROM public.restaurant_members
  WHERE restaurant_id = v_demo_id
  LIMIT 1;

  IF v_demo_user IS NULL THEN
    RAISE NOTICE 'SKIP: 7 no member linked to demo-dhaba yet (link one via 006_link_admin_user.sql.example to run RLS impersonation tests)';
  ELSE
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_demo_user, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';

    -- 7a. Can read and update own profile.
    SELECT COUNT(*)::integer INTO v_count FROM public.restaurant_profile WHERE restaurant_id = v_demo_id;
    UPDATE public.restaurant_profile SET tagline = 'M12 Check Tagline' WHERE restaurant_id = v_demo_id;
    IF v_count = 1 THEN
      v_pass := v_pass + 1; RAISE NOTICE 'PASS: 7a demo-dhaba member can read & update own profile';
    ELSE
      v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 7a demo-dhaba member saw % profile rows', v_count;
    END IF;

    -- 7b. Cannot read test-cafe profile or gallery.
    SELECT COUNT(*)::integer INTO v_count FROM public.restaurant_profile WHERE restaurant_id = v_cafe_id;
    IF v_count = 0 THEN
      v_pass := v_pass + 1; RAISE NOTICE 'PASS: 7b cannot read test-cafe profile';
    ELSE
      v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 7b read % test-cafe profile rows', v_count;
    END IF;

    SELECT COUNT(*)::integer INTO v_count FROM public.restaurant_gallery WHERE restaurant_id = v_cafe_id;
    IF v_count = 0 THEN
      v_pass := v_pass + 1; RAISE NOTICE 'PASS: 7c cannot read test-cafe gallery';
    ELSE
      v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 7c read % test-cafe gallery rows', v_count;
    END IF;

    -- 7d. Cannot update test-cafe profile (0 rows affected).
    UPDATE public.restaurant_profile SET tagline = 'HACKED' WHERE restaurant_id = v_cafe_id;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count = 0 THEN
      v_pass := v_pass + 1; RAISE NOTICE 'PASS: 7d cannot update test-cafe profile';
    ELSE
      v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 7d updated % test-cafe profile rows', v_count;
    END IF;

    -- 7e. Cannot insert gallery row for test-cafe.
    v_blocked := false;
    BEGIN
      INSERT INTO public.restaurant_gallery (restaurant_id, image_url, sort_order)
      VALUES (v_cafe_id, 'https://example.supabase.co/storage/v1/object/public/menu-images/cafe/gallery/hack.webp', 1);
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF v_blocked THEN
      v_pass := v_pass + 1; RAISE NOTICE 'PASS: 7e cannot insert gallery row for test-cafe';
    ELSE
      v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 7e inserted gallery row for test-cafe';
    END IF;

    -- 7f. Can insert & delete own gallery row.
    INSERT INTO public.restaurant_gallery (restaurant_id, image_url, sort_order)
    VALUES (v_demo_id, 'https://example.supabase.co/storage/v1/object/public/menu-images/demo/gallery/test.webp', 99);
    DELETE FROM public.restaurant_gallery WHERE restaurant_id = v_demo_id AND sort_order = 99;
    v_pass := v_pass + 1; RAISE NOTICE 'PASS: 7f can insert & delete own gallery row';

    -- 7g. Cannot delete test-cafe gallery row (0 rows affected).
    DELETE FROM public.restaurant_gallery WHERE id = v_cafe_gallery_id;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count = 0 THEN
      v_pass := v_pass + 1; RAISE NOTICE 'PASS: 7g cannot delete test-cafe gallery row';
    ELSE
      v_fail := v_fail + 1; RAISE NOTICE 'FAIL: 7g deleted % test-cafe gallery rows', v_count;
    END IF;

    EXECUTE 'RESET ROLE';
  END IF;

  RAISE NOTICE '==============================================';
  RAISE NOTICE 'M12 CHECKS SUMMARY: % PASSED, % FAILED', v_pass, v_fail;
  RAISE NOTICE '==============================================';
END;
$$;

ROLLBACK;
