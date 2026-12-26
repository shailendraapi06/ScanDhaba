# ScanDhaba — Security Review Report (V1 M10a + V2 M17a)

Code and SQL audit completed against the ScanDhaba M10a checklist and the Version 2 TRD (Sections 0, 3, 6–11).

## 1. Security Review Summary

| Item | Status | Notes |
| --- | --- | --- |
| RLS enabled on every table | OK | V1 (`001`–`003`): all 10 business tables. `009`: `rate_limits` has RLS ON with no policies. V2 (`010`–`011`): `restaurant_profile`, `restaurant_gallery`, and `bill_counters` all have RLS ON (`bill_counters` has no policies and all privileges revoked from `PUBLIC`/`anon`/`authenticated`). |
| `anon` has no database access | OK | Migration `003` revokes all privileges on tables, sequences, and functions (and sets default revokes) from `anon`. Migrations `010`–`012` revoke from `PUBLIC` and `anon` on all new tables and functions. |
| Admin policies scoped by `is_member(restaurant_id)` | OK | Verified in `003` and `010`. `restaurant_members` allows `SELECT` only where `user_id = auth.uid()`. `restaurant_profile` allows member `SELECT`/`UPDATE`; `restaurant_gallery` allows member `SELECT`/`INSERT`/`UPDATE`/`DELETE`. |
| No `INSERT` on `orders` / `order_items` for `authenticated` | OK | `003` grants `SELECT, UPDATE` on `orders` and `SELECT` only on `order_items`. Only `place_order()` (called by `service_role`) inserts orders. |
| `SECURITY DEFINER` functions, `search_path`, and grants | OK | Audited every function in migrations `001`–`012` (see Section 2). Every V2 `SECURITY DEFINER` function uses `SET search_path = public, pg_temp`, checks `is_member()` on RPCs, and revokes `PUBLIC`/`anon`. Minor V1 note: `is_member` uses `search_path = public` (not `public, pg_temp`), and `set_updated_at()` is `SECURITY INVOKER` without explicit `REVOKE FROM PUBLIC`. |
| Service-role client usage & browser bundle safety | OK | `scripts/check-secrets.mjs` (`prebuild`, 196 files scanned) confirms `service.ts` & `SUPABASE_SERVICE_ROLE_KEY` appear only in allowed server paths (`service.ts`, `env.ts`, `/api/public/*`, `/api/webhooks/*`, `src/lib/public/*`, `rateLimit*.ts`). Zero client components import `server-only` modules. |
| Admin pages, Server Actions & export routes auth | Fixed | `src/proxy.ts` verifies every `/admin/*` request via `getUser()`. Every admin page, Server Action, and both `/api/admin/export/*` routes verify auth and derive `restaurant_id` from membership. **Fixed in M17a:** `fetchActiveTablesWithStatus()` in `src/app/admin/(panel)/qr/actions.ts` previously took a caller-supplied `restaurantId` without calling `getAdminContext()`; it now calls `getAdminContext()` internally. |
| Public APIs: Zod, size limits, generic errors, no internal IDs, `no-store`, rate limits | OK | All 4 public API routes validate with Zod, return generic error codes, set `Cache-Control: no-store`, never expose `qr_token`/`restaurant_id`/`table_id`/`session_id`/`order_id`/`payment_id`, enforce size limits on writes (20 KB orders, 2 KB claim), and enforce rate limits via `src/lib/rateLimit.ts`. |
| Public website (`/`, `/menu`) allow-lists & price hiding | OK | `src/lib/public/site.ts` uses explicit column lists only (never `select("*")`). Public types omit all internal IDs, `qr_token`, `upi_id`, `gstin`, bill config, and customer data. When `public_menu_show_prices` is `false`, `price_paise` is omitted on the server. |
| `upi_id` exposure boundary | OK | Returned **only** by `GET /api/public/session` inside the `upi` object when `online_payment_enabled` is true, `upi_id` is set, an open session exists, and `balance_paise > 0`. |
| `gstin` and `fssai` exposure boundary | OK | `gstin` is returned **only** inside `session.bill.restaurant` of `GET /api/public/session` (and authenticated admin screens). `fssai` appears in `session.bill.restaurant` and intentionally in the public footer (`/` and `/menu`) per PRD F3. Neither appears in `GET /api/public/menu`. |
| Prices, tax, bill numbers, totals computed server-side | OK | Stored as integer paise; computed by `place_order()`, `session_summary`, `admin_bill_detail()`, and `history_sessions()`. Bill numbers are assigned atomically by trigger `assign_bill_no()` using `bill_counters`. |
| CSV exports (`/api/admin/export/bills`, `/api/admin/export/daily`) | OK | Session-bound Supabase client only (never service-role). Unauthenticated GETs return `401` JSON with no CSV data. Streams pages of 100 with `EXPORT_MAX_BILLS = 20000` (`413`), 366-day max range (`400`), `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, formula-injection prefixing (`= + - @ \t \r`), and zero customer names or phone numbers. |
| Customer privacy (History, Bills, Exports) | OK | Customer `customer_name` and `customer_phone` (optional inputs on checkout) appear **only** on the live admin Orders card (`src/components/admin/orders/TableCard.tsx`). Never returned by `admin_bill_detail`, `admin_history_*`, `admin_daily_summary`, CSV exports, or `/api/public/session`. |
| Storage bucket policies, size/type limits, path rule | OK | `004_storage.sql`: public read bucket `menu-images`, 2 MB limit, `image/webp|jpeg|png` only, write/delete restricted by regex UUID check + `is_member(folder[1]::uuid)`. Gallery uploads reuse `{restaurant_id}/gallery/{uuid}.webp` and server actions verify URL origin & restaurant path prefix. |
| Multi-tenant isolation | OK | Every business table has `restaurant_id`; composite FKs enforce tenant consistency (`001`); RLS enforces `is_member(restaurant_id)`; History/Bill/Export RPCs check `is_member()` first and reject foreign `table_id`s with `INVALID_FILTER`. |
| XSS & JSON-LD safety | OK | Zero `innerHTML`, `outerHTML`, `document.write`, `eval`, or `new Function`. Only one `dangerouslySetInnerHTML` exists (`src/app/(public)/page.tsx:104`), rendering `serializeJsonLd()` which replaces every `<` with `\u003c`. All owner/customer text renders as escaped React text nodes. |
| Open redirects, CSRF, cookie flags | OK | Login/logout redirect only to hardcoded internal paths (`/admin`, `/admin/login`). Next.js Server Actions include built-in Origin/CSRF protection. Supabase SSR cookies managed by `@supabase/ssr` over HTTPS on Vercel. |
| Security HTTP headers, `robots.txt`, `sitemap.xml`, `noindex` | Needs decision | `next.config.ts` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Content-Security-Policy-Report-Only` (with `frame-ancestors 'none'`) on `/:path*`. **Note:** `X-Frame-Options: DENY` is **not** currently emitted in `next.config.ts` (even though M10a docs listed it); owner should decide whether to add `X-Frame-Options: DENY` for standalone production deployment (kept omitted here to avoid breaking embedded preview frames). `robots.ts` allows `/`, `/menu`, `/privacy` and disallows `/admin`, `/api`, `/r`. `/admin` and `/r/[slug]` emit `noindex, nofollow`. |
| Environment validation & `/health` hardening | OK | `src/lib/env.ts` validates all vars with Zod without printing values. `DEFAULT_RESTAURANT_SLUG` and `NEXT_PUBLIC_APP_URL` (HTTPS, non-localhost) are strictly enforced when `VERCEL_ENV === "production"`. `/health` shows only `"OK"` / `"Not OK"` in production; `/api/health` returns `{ ok: true }` with no DB call. |
| Error pages & sensitive logging | OK | `not-found.tsx`, `error.tsx`, `global-error.tsx`, `r/[slug]/error.tsx` hide stack traces. Zero `console.log` calls in `src/`. Server logs never print `qr_token`, UPI IDs, phones, emails, or request bodies. |
| Dependencies (`bun audit` & `npm outdated`) | OK | `bun audit` reports **0 vulnerabilities** across 601 packages (`bun.lock`). Outdated packages reviewed in Section 6 (no risky upgrades applied). |
| QR token entropy & rotation | OK | Default `encode(gen_random_bytes(16), 'hex')` (128-bit random, 32 hex chars). Never logged or shown as text. Regenerating a QR immediately kills the old link. |
| `restaurants.slug` immutability at DB level | Needs decision | The UI never edits `slug`, though the `restaurants_update_members` RLS policy technically grants column-level `UPDATE` on the whole `restaurants` row (documented in M12). Consider column-level `GRANT UPDATE (name, logo_url, phone, address, is_active)` in a future migration. |
| UPI payment verification | Needs decision | Known limitation: UPI claims are **not** machine-verified until a payment gateway (Phase 3) is integrated. Staff must confirm credit in their own bank/UPI app. |
| Read rate limiting & public website rate limiting | Needs decision | Read APIs (`menu`, `session`) use best-effort per-instance memory limiting. Public SSR pages (`/` and `/menu`) have no app-level rate limiting; add Vercel Firewall rules (see `docs/deployment.md`). |
| Audit log of admin actions | Needs decision | No dedicated immutable audit-log table exists yet (only `created_at` / `updated_at` / `closed_reason`). |

---

## 2. Database Tables, Triggers & `SECURITY DEFINER` Functions Audit (Migrations `001`–`012`)

### Tables & Views Added in V2 (`010`–`011`)

| Object | Migration | RLS | Client Grants & Policies |
| --- | --- | --- | --- |
| `public.restaurant_profile` | `010` | ON | `anon`: none. `authenticated`: `SELECT, UPDATE` (`is_member(restaurant_id)`). `service_role`: ALL. |
| `public.restaurant_gallery` | `010` | ON | `anon`: none. `authenticated`: `SELECT, INSERT, UPDATE, DELETE` (`is_member(restaurant_id)`). `service_role`: ALL. |
| `public.bill_counters` | `011` | ON | `anon`/`authenticated`: none (no policies). `service_role`: ALL. |
| `public.table_sessions` (altered) | `011` | ON (from `003`) | Added `bill_no integer NOT NULL`, `bill_prefix text NOT NULL`, `UNIQUE (restaurant_id, bill_no)`. |

### Triggers (`001`–`011`)

| Trigger | Table | Timing / Event | Function |
| --- | --- | --- | --- |
| `trg_restaurants_create_settings` | `restaurants` | `AFTER INSERT` | `create_default_restaurant_settings()` |
| `trg_restaurant_settings_updated_at` | `restaurant_settings` | `BEFORE UPDATE` | `set_updated_at()` |
| `trg_orders_updated_at` | `orders` | `BEFORE UPDATE` | `set_updated_at()` |
| `trg_restaurant_profile_updated_at` | `restaurant_profile` | `BEFORE UPDATE` | `set_updated_at()` |
| `trg_restaurants_create_profile` | `restaurants` | `AFTER INSERT` | `create_default_restaurant_profile()` |
| `trg_restaurant_gallery_limit` | `restaurant_gallery` | `BEFORE INSERT` | `enforce_restaurant_gallery_limit()` |
| `trg_table_sessions_assign_bill_no` | `table_sessions` | `BEFORE INSERT` | `assign_bill_no()` |

### Functions & Effective `EXECUTE` Grants (`001`–`012`)

Note: Migration `003` ran `REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM anon` and `ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon`.

| Function | Migration | Security | `search_path` | Caller Check | Executable By |
| --- | --- | --- | --- | --- | --- |
| `public.set_updated_at()` | `001` | `INVOKER` | *(default)* | Trigger helper | `PUBLIC` (Postgres default), `authenticated`, `service_role` *(revoked from `anon` in `003`)* |
| `public.create_default_restaurant_settings()` | `001` | `DEFINER` | `public, pg_temp` | Trigger helper | `PUBLIC` (Postgres default), `authenticated`, `service_role` *(revoked from `anon` in `003`)* |
| `public.is_member(uuid)` | `002` | `DEFINER` | `public` | Checks `auth.uid()` | `PUBLIC` (Postgres default), `authenticated`, `service_role` *(revoked from `anon` in `003`)* |
| `public.place_order(...)` | `002` | `DEFINER` | `public, pg_temp` | Validates `slug` + `qr_token` | `service_role` only (`PUBLIC`, `anon`, `authenticated` revoked) |
| `public.admin_set_order_status(...)` | `007` | `DEFINER` | `public, pg_temp` | `is_member()` (`FORBIDDEN`) | `authenticated`, `service_role` (`PUBLIC`, `anon` revoked) |
| `public.admin_record_payment(...)` | `007` | `DEFINER` | `public, pg_temp` | `is_member()` (`FORBIDDEN`) | `authenticated`, `service_role` (`PUBLIC`, `anon` revoked) |
| `public.admin_resolve_payment(...)` | `007` | `DEFINER` | `public, pg_temp` | `is_member()` (`FORBIDDEN`) | `authenticated`, `service_role` (`PUBLIC`, `anon` revoked) |
| `public.admin_close_session(...)` | `007` | `DEFINER` | `public, pg_temp` | `is_member()` (`FORBIDDEN`) | `authenticated`, `service_role` (`PUBLIC`, `anon` revoked) |
| `public.claim_upi_payment(...)` | `008` | `DEFINER` | `public, pg_temp` | Validates `slug` + `qr_token` | `service_role` only (`PUBLIC`, `anon`, `authenticated` revoked) |
| `public.check_rate_limit(...)` | `009` | `DEFINER` | `public, pg_temp` | Validates bounds | `service_role` only (`PUBLIC`, `anon`, `authenticated` revoked) |
| `public.create_default_restaurant_profile()` | `010` | `DEFINER` | `public, pg_temp` | Trigger helper | Owner / trigger only (`PUBLIC`, `anon`, `authenticated` revoked) |
| `public.enforce_restaurant_gallery_limit()` | `010` | `DEFINER` | `public, pg_temp` | Trigger helper | Owner / trigger only (`PUBLIC`, `anon`, `authenticated` revoked) |
| `public.assign_bill_no()` | `011` | `DEFINER` | `public, pg_temp` | Trigger helper | Owner / trigger only (`PUBLIC`, `anon`, `authenticated` revoked) |
| `public.bill_label(text, integer)` | `011` | `INVOKER` (`IMMUTABLE`) | *(default)* | Pure formatter | `authenticated`, `service_role` (`PUBLIC`, `anon` revoked) |
| `public.admin_bill_detail(uuid)` | `011` | `DEFINER` | `public, pg_temp` | `is_member()` (`FORBIDDEN`) | `authenticated` (`PUBLIC`, `anon` revoked) |
| `public.history_window(uuid, date, date)` | `012` | `DEFINER` | `public, pg_temp` | Internal helper | Owner / definer only (`PUBLIC`, `anon`, `authenticated` revoked) |
| `public.history_sessions(...)` | `012` | `DEFINER` | `public, pg_temp` | Internal helper | Owner / definer only (`PUBLIC`, `anon`, `authenticated` revoked) |
| `public.admin_history_bills(...)` | `012` | `DEFINER` | `public, pg_temp` | `is_member()` (`FORBIDDEN`) | `authenticated` (`PUBLIC`, `anon`, `authenticated` revoked then granted to `authenticated`) |
| `public.admin_history_bills_totals(...)` | `012` | `DEFINER` | `public, pg_temp` | `is_member()` (`FORBIDDEN`) | `authenticated` |
| `public.admin_history_orders(...)` | `012` | `DEFINER` | `public, pg_temp` | `is_member()` (`FORBIDDEN`) | `authenticated` |
| `public.admin_history_orders_totals(...)` | `012` | `DEFINER` | `public, pg_temp` | `is_member()` (`FORBIDDEN`) | `authenticated` |
| `public.admin_daily_summary(...)` | `012` | `DEFINER` | `public, pg_temp` | `is_member()` (`FORBIDDEN`) | `authenticated` |

No function is executable by `anon`.

---

## 3. Public Data Allow-Lists (V2)

| Surface | Allowed Fields | Explicitly Excluded |
| --- | --- | --- |
| `GET /` (`PublicSiteData`) | `restaurant`: `name`, `logo_url`, `phone`, `address`; `profile`: `tagline`, `about`, `features`, `map_url`, `whatsapp`, `instagram_url`, `facebook_url`, `timings`, `fssai`, website switches; `gallery`: `image_url`, `sort_order`; `popularItems` (≤8): `name`, `description`, `image_url`, `is_veg`, optional `price_paise` | All IDs, `slug`, `qr_token`, `upi_id`, `gstin`, bill config, `business_day_start`, orders, payments, customer data |
| `GET /menu` (`PublicMenuData`) | Same `restaurant`, `profile`, `gallery`, plus `categories` (`name`, `items[]` with `name`, `description`, `image_url`, `is_veg`, `is_popular`, `is_available`, optional `price_paise`). Empty categories dropped; unavailable filtered if configured; `price_paise` key omitted when hidden. | Same exclusions as `/` |
| `GET /api/public/menu` | `restaurant` (`name`, `slug`, `logo_url`), `table` (`label`), `settings`, `categories`, `items`, open `session` summary (`bill_paise`, `paid_paise`, `balance_paise`, `payment_status`) | `qr_token`, `restaurant_id`, `table_id`, `session_id`, `upi_id`, `gstin`, `fssai`, customer data |
| `GET /api/public/session` | `restaurant` (`name`), `table` (`label`), `settings`, `session` (`opened_at`, `orders`, totals, `payment_status`, `payment_claim`, `paid_methods`, `bill` with `label`, `opened_at`, `cash_paise`, `upi_paise`, `restaurant.{name,address,phone,logo_url,gstin,fssai,bill_footer,tax_label,show_gst_split,tax_percent}`), conditional `upi` (`upi_id`, `link`) | `qr_token`, `restaurant_id`, `table_id`, `session_id`, order/payment IDs, `customer_name`, `customer_phone` |
| `GET /api/admin/export/*` | Auth-only CSV download: Bills (17 cols) & Daily summary (9 cols). Never returns customer fields or totals row. | `customer_name`, `customer_phone`, `qr_token`, `upi_id`, `restaurant_id`, `session_id` |

---

## 4. Rate Limit Table (`src/lib/rateLimitConfig.ts`)

| Endpoint | Token Limit | IP Limit | Window | Store |
| --- | --- | --- | --- | --- |
| `POST /api/public/orders` | `10` (`orders:tok`) | `30` (`orders:ip`) | `600s` (10 min) | Database (`rate_limits`) |
| `POST /api/public/payments/upi-claim` | `10` (`upi:tok`) | `30` (`upi:ip`) | `600s` (10 min) | Database (`rate_limits`) |
| `GET /api/public/menu` | `60` (`menu:tok`) | `300` (`menu:ip`) | `60s` (1 min) | Memory (per instance) |
| `GET /api/public/session` | `60` (`session:tok`) | `600` (`session:ip`) | `60s` (1 min) | Memory (per instance) |
| `GET /`, `GET /menu` | *(none)* | *(none)* | — | Server-rendered (`"use cache"`, `revalidate: 60s`); protect with Vercel Firewall rule |
| `GET /api/admin/export/*` | Auth-only (`401`/`403`) | *(none)* | — | Session cookie required |

---

## 5. Known Limitations (Honest Summary)

1. **UPI claims are human-verified:** A customer tapping *"I have paid"* creates a pending claim; ScanDhaba cannot confirm bank settlement until Phase 3 payment gateway webhooks are integrated.
2. **In-memory read rate limiting:** On Vercel serverless, read limits (`menu`, `session`) reset per cold-started instance. Database-backed limits protect all write endpoints (`orders`, `upi-claim`).
3. **Public SSR pages not app rate-limited:** `/` and `/menu` rely on Next.js caching (`use cache`, 60s revalidate / 300s expire) rather than app-level rate limiting. Add a Vercel Firewall rate-limit rule before high traffic.
4. **No admin audit trail yet:** Past status transitions, cancellations, forced closes, and edits aren't recorded in a separate immutable audit table.
5. **PDF is image-based:** Bill PDFs wrap a high-DPI JPEG rendered by `html-to-image` inside `jsPDF`, so text is not selectable/searchable. This guarantees accurate `₹` and Hindi/Devanagari rendering across devices.
6. **Bill series & GST wording need accountant review:** The receipt intentionally says `"Bill"` (not `"Tax Invoice"`), and in GST split mode the printed half percentage uses the **current** `tax_percent`. Confirm numbering series and GST compliance with an accountant.
7. **Offset pagination:** `admin_history_bills` and `admin_history_orders` use `LIMIT`/`OFFSET` (fast for thousands of bills; revisit if a single restaurant exceeds tens of thousands per range).
8. **CSP is Report-Only & `X-Frame-Options` omitted:** `Content-Security-Policy-Report-Only` monitors violations without breaking Next.js inline scripts/styles. `X-Frame-Options: DENY` is not currently set in `next.config.ts`; decide whether to enable it on standalone Vercel deployments.
9. **No email MFA / brute-force captcha on admin login:** Supabase Auth handles password rate limiting; use strong passwords (10+ chars).
10. **Changing `business_day_start` regroups older bills:** History and CSV exports recompute day windows dynamically; underlying timestamps and bill numbers never change.

---

## 6. Dependency Status (`bun audit` & `npm outdated`)

- `bun audit`: **0 vulnerabilities** (601 packages checked via `bun.lock`).
- Outdated packages **not upgraded** in M17a (kept pinned to avoid introducing unverified visual/Safari regressions before release):
  - `html-to-image`: `2.3.9` → `2.3.13` (patch — pinned per TRD M14; avoid changing without real-device Safari JPG/PDF re-test)
  - `tailwindcss` / `@tailwindcss/turbopack`: `4.3.3` → `4.3.5` (patch)
  - `@types/node`: `20.19.43` → `26.6.12` (major — keep aligned with Node runtime)
  - `typescript`: `5.9.3` → `7.1.2` (major — do not upgrade blindly)
