# ScanDhaba — Security Review Report (M10a)

Code and SQL audit completed against the ScanDhaba M10a security checklist.

| Item | Status | Notes |
| --- | --- | --- |
| RLS enabled on every table | OK | Migrations `001`–`003` enable RLS on all 10 business tables; Migration `009` enables RLS on `rate_limits` with **no policies** (deny all for `anon`/`authenticated`). |
| `anon` has no database access | OK | Migration `003` revokes all privileges on tables, sequences, and functions (and default privileges) from `anon`. Customers only hit `/api/public/*`. |
| Admin policies scoped by `is_member(restaurant_id)` | OK | Verified in `003_rls_grants_realtime.sql`. `restaurant_members` allows `SELECT` only where `user_id = auth.uid()`. |
| No `INSERT` on `orders` / `order_items` for `authenticated` | OK | `003` grants `SELECT, UPDATE` on `orders` and `SELECT` only on `order_items`. Only `place_order()` (called by `service_role`) inserts orders. |
| `SECURITY DEFINER` functions, `search_path`, and grants | OK | Audited every function below (see Section 2). Every function sets `search_path` and revokes `PUBLIC`/`anon` execute. |
| Service-role client usage & browser bundle safety | Fixed | Removed `createSupabaseServiceClient` from `src/app/health/page.tsx`. Added `scripts/check-secrets.mjs` (`prebuild`) verifying `service.ts` & `SUPABASE_SERVICE_ROLE_KEY` appear only in allowed server files (`service.ts`, `env.ts`, `/api/public/*`, `/api/webhooks/*`, `rateLimit*.ts`). |
| Public APIs: Zod, size limits, generic errors, no internal IDs, `no-store`, rate limits | Fixed | All 4 public routes validate with Zod, return generic error codes, set `Cache-Control: no-store`, never expose `qr_token`/`restaurant_id`/`table_id`/`session_id`/`order_id`/`payment_id`, enforce size limits on writes (20 KB orders, 2 KB claim), and now enforce rate limits via `src/lib/rateLimit.ts`. |
| `upi_id` exposure boundary | OK | Returned **only** by `GET /api/public/session` inside the `upi` object when `online_payment_enabled` is true, `upi_id` is set, an open session exists, and `balance_paise > 0`. |
| Prices, tax, payment status computed server-side | OK | Stored as integer paise; computed inside `public.place_order()` and `public.session_summary` view. Client `computePricing()` is preview only. |
| Storage bucket policies, size/type limits, path rule | OK | `004_storage.sql`: public read bucket `menu-images`, 2 MB limit, `image/webp|jpeg|png` only, write/delete restricted by regex UUID check + `is_member(folder[1]::uuid)`. |
| Admin routes & Server Actions auth | OK | `src/proxy.ts` verifies every `/admin/*` request via `supabase.auth.getUser()` (never `getSession()`). All Server Actions in `(panel)/actions.ts`, `menu/actions.ts`, `qr/actions.ts`, and `lib/admin/actions.ts` re-check the user and derive `restaurant_id` from membership. |
| Multi-tenant isolation | OK | Every business table has `restaurant_id`; composite FKs enforce tenant consistency in Postgres (`001`); RLS enforces `is_member(restaurant_id)` for admin; `resolvePublicTable` matches `slug` + `qr_token` + `restaurant_id` for customers. Isolation tests added to `docs/launch-checklist.md`. |
| XSS protection | OK | Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` occurrences across `src/`. All menu names, notes, and customer inputs render as escaped React text nodes. |
| Open redirects, CSRF, cookie flags | OK | Login/logout redirect only to hardcoded internal paths (`/admin`, `/admin/login`). Next.js Server Actions include built-in Origin/CSRF protection. Supabase SSR auth cookies managed by `@supabase/ssr` with HTTPS on Vercel. |
| Security HTTP headers & robots/noindex | Fixed | Added `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, and `Content-Security-Policy-Report-Only` in `next.config.ts`. Added `src/app/robots.ts` and `robots: { index: false, follow: false }` on `/admin` and `/r/[slug]`. |
| Environment validation & `/health` hardening | Fixed | Added `src/lib/env.ts` (Zod validation, never prints values). `/health` now displays only `"OK"` / `"Not OK"` in production. Added `GET /api/health` returning `{ ok: true }` with no DB query. |
| Error pages & sensitive logging | Fixed | Added `not-found.tsx`, `error.tsx`, `global-error.tsx`, `r/[slug]/error.tsx` (no stack traces). Verified zero `console.log` of `qr_token`, UPI IDs, phones, emails, or request bodies. |
| Dependencies (`npm audit`) | OK | `npm audit` reports **0 vulnerabilities**. Outdated major/minor packages documented in Section 4 (no risky upgrades applied). |
| QR token entropy & rotation | OK | Default `encode(gen_random_bytes(16), 'hex')` (128-bit random, 32 hex chars). Never logged or printed as text in UI. Regenerate QR immediately invalidates the old token. |
| UPI payment verification | Needs decision | Known MVP limitation: UPI claims are **not** machine-verified until a payment gateway (Razorpay/Cashfree) is integrated in Phase 3. Staff must verify credit in their bank/UPI app. |
| Read rate limiting on serverless | Needs decision | Known limitation: in-memory limiter is per serverless instance (best effort). Mitigate with Vercel Firewall rules before high-traffic launch. |
| Audit log of admin actions | Needs decision | Known limitation: no dedicated audit-log table exists yet (only `created_at` / `updated_at` / `closed_reason`). Recommended post-pilot improvement. |

---

## 2. `SECURITY DEFINER` Functions & Grants Audit

| Function | Migration | `search_path` | Caller Check | `EXECUTE` Grants |
| --- | --- | --- | --- | --- |
| `public.is_member(uuid)` | `002` | `public` | Checks `auth.uid()` in `restaurant_members` | `authenticated` (revoked from `anon` in `003`) |
| `public.place_order(...)` | `002` | `public, pg_temp` | Validates `slug` + `qr_token` | `service_role` only (`PUBLIC`, `anon`, `authenticated` revoked) |
| `public.admin_set_order_status(...)` | `007` | `public, pg_temp` | `is_member(restaurant_id)` (`FORBIDDEN`) | `authenticated`, `service_role` (`PUBLIC`, `anon` revoked) |
| `public.admin_record_payment(...)` | `007` | `public, pg_temp` | `is_member(restaurant_id)` (`FORBIDDEN`) | `authenticated`, `service_role` (`PUBLIC`, `anon` revoked) |
| `public.admin_resolve_payment(...)` | `007` | `public, pg_temp` | `is_member(restaurant_id)` (`FORBIDDEN`) | `authenticated`, `service_role` (`PUBLIC`, `anon` revoked) |
| `public.admin_close_session(...)` | `007` | `public, pg_temp` | `is_member(restaurant_id)` (`FORBIDDEN`) | `authenticated`, `service_role` (`PUBLIC`, `anon` revoked) |
| `public.claim_upi_payment(...)` | `008` | `public, pg_temp` | Validates `slug` + `qr_token` | `service_role` only (`PUBLIC`, `anon`, `authenticated` revoked) |
| `public.check_rate_limit(...)` | `009` | `public, pg_temp` | Validates bounds (`INVALID_INPUT`) | `service_role` only (`PUBLIC`, `anon`, `authenticated` revoked) |

---

## 3. Known MVP Limitations (Honest Summary)

1. **UPI claims are human-verified:** A customer tapping *"I have paid"* creates a pending claim; ScanDhaba cannot confirm bank settlement until Phase 3 payment gateway webhooks are added.
2. **In-memory read rate limiting:** On Vercel serverless, read limits (`menu`, `session`) reset per cold-started instance. Database-backed limits protect all write endpoints (`orders`, `upi-claim`).
3. **No admin audit trail yet:** Past status transitions and deletions/edits aren't logged to a separate immutable audit table (orders keep `updated_at`, closed sessions keep `closed_reason`).
4. **CSP is Report-Only:** `Content-Security-Policy-Report-Only` monitors violations without breaking inline Next.js styles/scripts. Tighten to enforcing CSP after monitoring real browser reports in production.
5. **No email MFA / brute-force captcha on admin login:** Supabase Auth handles password rate limiting; enable MFA/strong passwords and consider captcha for scaling beyond the pilot.
6. **`src/lib/env.ts` in `check:secrets` allowlist:** Added `src/lib/env.ts` alongside `service.ts` and `rateLimit*.ts` because it validates `SUPABASE_SERVICE_ROLE_KEY` on the server (guarded by `import "server-only"`).

---

## 4. Dependency Status (`npm audit` & `npm outdated`)

- `npm audit`: **0 vulnerabilities**.
- Outdated packages **not upgraded** in M10a to avoid unintended behavior changes:
  - `@supabase/supabase-js`: `2.120.1` → `2.121.0` (minor)
  - `lucide-react`: `1.94.0` → `1.96.0` (minor)
  - `tailwindcss` / `@tailwindcss/turbopack`: `4.3.3` → `4.3.5` (patch)
  - `@types/node`: `20.19.43` → `26.6.12` (major — keep aligned with Node runtime)
  - `typescript`: `5.9.3` → `7.1.2` (major — do not upgrade blindly)
