# ScanDhaba — Database Notes (M2)

Plain-language reference for the Supabase PostgreSQL schema created in Module M2.

> **Source of truth:** `docs/TableTap TRD Technical Requirements Document.md` (§4, §6, §7, §8, §9, §12). Never edit an already-applied migration — always add a new numbered migration instead.

---

## 1. Tables Summary

All primary keys are `uuid` (`gen_random_uuid()`), timestamps are `timestamptz` (`now()`), money is integer paise (`₹180.50` = `18050`), and status/method columns are `text` with `CHECK` constraints.

| Table | Purpose | Key Rules |
| --- | --- | --- |
| `restaurants` | Tenant root (one row per restaurant) | Unique `slug` matching `^[a-z0-9]+(-[a-z0-9]+)*$`. Inserting a row auto-creates `restaurant_settings`. |
| `restaurant_members` | Links `auth.users` to a restaurant (`owner` or `staff`) | Unique `(restaurant_id, user_id)`. Used by `is_member()`. |
| `restaurant_settings` | One-to-one config per restaurant (UPI, tax, service charge, ordering toggles, sound alerts) | `tax_percent` and `service_charge_percent` in `0..100`. `updated_at` trigger. |
| `restaurant_tables` | Physical tables with secret `qr_token` | Default token `encode(gen_random_bytes(16), 'hex')` (32 chars). Unique `(restaurant_id, label)` and `qr_token`. |
| `menu_categories` | Menu sections (Starters, Main Course, etc.) | Unique `(restaurant_id, name)`. |
| `menu_items` | Dishes with price in paise, veg/popular/available/archived flags | Composite FK `(category_id, restaurant_id)` → `menu_categories` (`ON DELETE RESTRICT`). |
| `table_sessions` | One guest visit / running bill per table | Composite FK `(table_id, restaurant_id)` → `restaurant_tables`. Partial unique index enforces **only one `open` session per table**. |
| `orders` | One batch of items sent on a Place Order tap | Composite FK `(session_id, restaurant_id)` → `table_sessions`. Unique `(restaurant_id, order_no)`. `updated_at` trigger. |
| `order_items` | Line items belonging to an order | Snapshots `name_snapshot` and `unit_price_paise` at order time. `quantity` in `1..20`. `menu_item_id` uses `ON DELETE RESTRICT` so past items are archived instead of deleted. |
| `payments` | Money received or claimed against a session | Composite FK `(session_id, restaurant_id)` → `table_sessions`. `amount_paise > 0`. `status` has no default (always explicit). Partial unique index on `gateway_ref` when not null. `created_by` nullable (`null` = customer or gateway). |

---

## 2. Views & Functions

- **`is_member(rid uuid)`** (`SECURITY DEFINER`, `STABLE`): returns `true` when `auth.uid()` belongs to `rid` in `restaurant_members`. Used in all RLS and Storage policies.
- **`session_summary` view** (`security_invoker = true`): derives `bill_paise` (orders not in `cancelled`, `pending_approval`), `paid_paise` (`confirmed` payments), `balance_paise` (`GREATEST(bill - paid, 0)`), `payment_status` (`unpaid` / `part_paid` / `paid`), and `has_pending_payment`.
- **`place_order(p_slug, p_token, p_items, p_note, p_customer_name, p_customer_phone)`** (`SECURITY DEFINER`, callable by `service_role` **only**): validates table/token, locks table and `restaurant_settings` rows, validates items and loads DB prices, finds or creates the open session, calculates integer-paise subtotal/service/tax/total with round-half-up, assigns the next `order_no`, inserts `orders` + `order_items`, and returns summary JSON.

### `place_order` Error Codes

| Error Message | When Raised | Extra Info |
| --- | --- | --- |
| `INVALID_TABLE` | Restaurant missing/inactive or QR token invalid/inactive | — |
| `ORDERING_PAUSED` | `restaurant_settings.accept_orders` is `false` | — |
| `EMPTY_ORDER` | `p_items` is null, not an array, or has 0 items | — |
| `TOO_MANY_LINES` | `p_items` has more than 50 lines | — |
| `INVALID_QUANTITY` | Line quantity is missing, not a JSON integer, or outside `1..20` | — |
| `ITEM_UNAVAILABLE` | One or more items do not exist, belong to another restaurant, are archived, or are out of stock | Exception `DETAIL` is a JSON array of offending `menu_item_id` strings |

---

## 3. Security, Realtime & Storage

- **RLS** is enabled on all 10 tables.
- **`anon` role** has all privileges revoked on existing and future objects in `public` (customers always talk to `/api/public/*` using `service_role` on the server).
- **`authenticated` role** has table grants and RLS policies strictly scoped by `is_member(restaurant_id)` (or `user_id = auth.uid()` on `restaurant_members`). `orders` cannot be inserted or deleted by authenticated users directly; `order_items` is `SELECT` only via parent order membership.
- **Realtime:** `orders`, `payments`, and `table_sessions` are added to `supabase_realtime` with `REPLICA IDENTITY FULL`.
- **Storage:** Public bucket `menu-images` (2 MB max, `image/webp`, `image/jpeg`, `image/png`). Authenticated `INSERT`, `UPDATE`, `DELETE` are restricted to `{restaurant_id}/filename` where the UUID folder matches `is_member(...)`.

---

## 4. Migration Run Order (Supabase SQL Editor)

Run each file once, in this exact order, on an empty Supabase project:

1. `supabase/migrations/001_schema.sql`
2. `supabase/migrations/002_functions_views.sql`
3. `supabase/migrations/003_rls_grants_realtime.sql`
4. `supabase/migrations/004_storage.sql`
5. `supabase/migrations/005_seed_demo.sql`
6. *(Manual, once)* Create an admin user in Supabase Dashboard → Authentication → Users, copy `supabase/migrations/006_link_admin_user.sql.example`, replace `YOUR_EMAIL_HERE`, and run it once in the SQL Editor (do not commit your real email).

---

## 5. How to Run Checks & Dev Reset

- **Verification checks:** Paste `supabase/tests/m2_checks.sql` into the Supabase SQL Editor after running `001`–`005` and click Run. It is wrapped in `BEGIN ... ROLLBACK`, so zero test data is saved. Check the **Messages** tab for `PASS:` / `FAIL:` lines and the final summary (`16 PASSED, 0 FAILED` — covering checks 1, 2, 3, 4a–4d, 5, 6a–6d, 7, 8, 9a–9b).
- **Dev reset (DESTRUCTIVE — dev only):** Paste `supabase/dev/reset.sql` into the SQL Editor to drop all ScanDhaba tables, views, functions, and `menu-images` policies (does not touch `auth.users`) before re-running `001`–`005`.

---

## 6. Additions / Differences vs. TRD

1. **`orders.status` in `session_summary`:** TRD §6 mentions excluding `"cancelled and not pending approval or rejected"`, while TRD §7 has no `rejected` order status (only `payments` has `rejected`). `session_summary` excludes `('cancelled', 'pending_approval')` only.
2. **`session_summary` when `bill_paise = 0`:** TRD §6 defines `unpaid` for `paid = 0 and bill > 0` and `paid` for `paid >= bill`. To resolve the `0/0` case clearly, `session_summary` returns `'unpaid'` when `bill_paise = 0 OR paid_paise = 0`.
3. **Composite Foreign Keys & Uniqueness:** Added `UNIQUE (id, restaurant_id)` + composite FKs on `menu_items`, `table_sessions`, `orders`, and `payments` for DB-level tenant integrity, plus `UNIQUE (restaurant_id, label)` on `restaurant_tables`, `UNIQUE (restaurant_id, name)` on `menu_categories`, `UNIQUE (restaurant_id, order_no)` on `orders`, and slug regex `CHECK` on `restaurants`.
4. **Timestamps & Auto-settings:** Added `created_at` and `updated_at` on `restaurant_settings`, an `AFTER INSERT` trigger on `restaurants` to auto-create its default settings row, and `set_updated_at()` triggers on `restaurant_settings` and `orders`.
5. **Extra Indexes:** Added `idx_restaurant_members_user` and `idx_order_items_order` beyond the 4 indexes listed in TRD §6.
6. **Extra `place_order` validations & error codes:** Added `EMPTY_ORDER`, `TOO_MANY_LINES`, `INVALID_QUANTITY` (strict JSON integer 1..20), string length caps (order note 300, line note 120, name 60, phone 20), and `SELECT ... FOR UPDATE` on `restaurant_settings` to guarantee race-free `order_no` assignment.
7. **Seed Data:** `005_seed_demo.sql` seeds both `demo-dhaba` and a second tenant `test-cafe` (per TRD §16 isolation testing).
8. **Storage & `payments` grants:** Added explicit `menu-images` bucket limits (2 MB; webp/jpeg/png) and UUID-checked folder policies. Allowed `authenticated` INSERT/UPDATE on `payments` directly (status-transition enforcement will move behind `/api/admin/*` in later modules).

---

## 7. Admin Order Functions (Migration 007 — M8)

Four `SECURITY DEFINER` PL/pgSQL functions (`SET search_path = public, pg_temp`) added in `supabase/migrations/007_admin_order_functions.sql`. Each checks `is_member(restaurant_id)` (`FORBIDDEN` otherwise) and locks `table_sessions` **before** `orders` or `payments` (`FOR UPDATE`). Executable by `authenticated` and `service_role` only (`PUBLIC` / `anon` revoked).

| Function | Purpose | Error Codes |
| --- | --- | --- |
| `admin_set_order_status(p_order_id, p_new_status, p_expected_updated_at)` | Moves an order along TRD §7 transitions (`pending_approval → new \| cancelled`, `new → preparing \| cancelled`, `preparing → served \| cancelled`) with optional optimistic `updated_at` check | `NOT_FOUND`, `FORBIDDEN`, `SESSION_CLOSED`, `STALE`, `INVALID_STATUS`, `INVALID_TRANSITION` |
| `admin_record_payment(p_session_id, p_amount_paise, p_method)` | Inserts a confirmed `cash` or `upi_counter` payment (partial allowed; blocks overpayment) and returns updated summary | `NOT_FOUND`, `FORBIDDEN`, `SESSION_CLOSED`, `INVALID_METHOD`, `INVALID_AMOUNT`, `NOTHING_DUE`, `AMOUNT_EXCEEDS_BALANCE` |
| `admin_resolve_payment(p_payment_id, p_action)` | Confirms or rejects a `pending` `upi_online` customer claim (overpayment allowed on confirm) and returns updated summary | `NOT_FOUND`, `FORBIDDEN`, `INVALID_ACTION`, `SESSION_CLOSED`, `ALREADY_RESOLVED`, `INVALID_METHOD` |
| `admin_close_session(p_session_id, p_force, p_reason)` | Normal close checks `ORDERS_NOT_SERVED` → `PENDING_PAYMENT` → `NOT_PAID`. Force close rejects pending payments and records `closed_reason = 'forced'` (plus trimmed reason max 120 chars). Never deletes orders/payments | `NOT_FOUND`, `FORBIDDEN`, `ALREADY_CLOSED`, `ORDERS_NOT_SERVED`, `PENDING_PAYMENT`, `NOT_PAID` |

**Verification checks:** Paste `supabase/tests/m8_checks.sql` into Supabase SQL Editor after running `007_admin_order_functions.sql` (wrapped in `BEGIN ... ROLLBACK`).

---

## 8. Customer UPI Claim Function (Migration 008 — M9)

One `SECURITY DEFINER` PL/pgSQL function (`SET search_path = public, pg_temp`) added in `supabase/migrations/008_claim_upi_payment.sql`. Executable by `service_role` only (`PUBLIC`, `anon`, and `authenticated` revoked).

| Function | Purpose | Error Codes |
| --- | --- | --- |
| `claim_upi_payment(p_slug, p_token)` | Validates active restaurant/table, locks open session (`FOR UPDATE`), verifies `online_payment_enabled` & non-empty `upi_id`, reads `session_summary.balance_paise`, reuses an existing `pending` `upi_online` claim (`already_pending: true`), blocks after 5 rejected `upi_online` claims, or inserts a new `pending` `upi_online` payment for full `balance_paise` (`created_by = NULL`). Never returns internal IDs | `INVALID_TABLE`, `NO_OPEN_SESSION`, `ONLINE_PAYMENT_DISABLED`, `NOTHING_DUE`, `TOO_MANY_CLAIMS` |

**Verification checks:** Paste `supabase/tests/m9_checks.sql` into Supabase SQL Editor after running `008_claim_upi_payment.sql` (wrapped in `BEGIN ... ROLLBACK`). See `docs/payment-notes.md` for full contract and phone testing checklist.

---

## 9. Rate Limits Table & Function (Migration 009 — M10a)

Added in `supabase/migrations/009_rate_limits.sql`.

- **Table `public.rate_limits`:** `(bucket_key, window_start)` primary key, `hit_count integer`. RLS enabled with **no policies**; all privileges revoked from `PUBLIC`, `anon`, and `authenticated`. Only `service_role` and `postgres` access it.
- **Function `check_rate_limit(p_key, p_limit, p_window_seconds)`:** `SECURITY DEFINER`, `SET search_path = public, pg_temp`, executable by `service_role` only. Fixed-window atomic `INSERT ... ON CONFLICT DO UPDATE RETURNING hit_count`. Returns `{ allowed, remaining, retry_after_seconds }`. Validates inputs (`INVALID_INPUT`). Prunes buckets older than 1 day on ~1 in 200 calls.

**Verification checks:** Paste `supabase/tests/m10_checks.sql` into Supabase SQL Editor after running `009_rate_limits.sql` (wrapped in `BEGIN ... ROLLBACK`). See `docs/rate-limit-notes.md`.

---

## 10. Restaurant Profile & Gallery (Migration 010 — M12)

Added in `supabase/migrations/010_restaurant_profile.sql`. Phone and address remain strictly on `public.restaurants` (single source of truth).

| Object | Purpose | Key Rules / Security |
| --- | --- | --- |
| `public.restaurant_profile` | 1:1 public site, timings, bill config & business day start per restaurant | `CHECK` constraints for URLs (`https://`), `whatsapp` (8–15 digits), `gstin` (15-char pattern), `fssai` (14 digits), `bill_prefix` (`^[A-Z0-9]{1,6}$`), `tax_label` (`Tax`/`GST`), `cardinality(features) <= 12`, `jsonb_typeof(timings) = 'object'`. `set_updated_at()` trigger. RLS: `authenticated` `SELECT`/`UPDATE` via `is_member(restaurant_id)` (no client `INSERT`/`DELETE`). No `anon` access. |
| `create_default_restaurant_profile()` | `AFTER INSERT` trigger on `restaurants` | `SECURITY DEFINER`, `SET search_path = public, pg_temp`. Auto-creates default profile row (`ON CONFLICT DO NOTHING`); migration also backfills existing restaurants. Execute revoked from `PUBLIC`/`anon`/`authenticated`. |
| `public.restaurant_gallery` | Ordered gallery photos per restaurant (`id`, `restaurant_id`, `image_url`, `sort_order`, `created_at`) | Indexed on `(restaurant_id, sort_order)`. RLS: `authenticated` full CRUD via `is_member(restaurant_id)`. No `anon` access. Files live in `menu-images/{restaurant_id}/gallery/{uuid}.webp`. |
| `enforce_restaurant_gallery_limit()` | `BEFORE INSERT` trigger on `restaurant_gallery` | `SECURITY DEFINER`, `SET search_path = public, pg_temp`. Locks `restaurant_profile` row `FOR UPDATE`, raises `GALLERY_FULL` when 10 photos already exist. Execute revoked from `PUBLIC`/`anon`/`authenticated`. |

**Verification checks:** Paste `supabase/tests/m12_checks.sql` into Supabase SQL Editor after running `010_restaurant_profile.sql` (wrapped in `BEGIN ... ROLLBACK`). See `docs/restaurant-page-notes.md`.

---

## 11. Bills & Counters (Migration 011 — M14)

Added in `supabase/migrations/011_bills.sql` (V2 F5). Does **not** modify `place_order` or any V1 function/view.

| Object | Purpose | Key Rules / Security |
| --- | --- | --- |
| `public.bill_counters` | Per-restaurant sequential bill counter (`restaurant_id` PK, `last_no integer not null default 0`) | RLS enabled with **no policies**; all privileges revoked from `PUBLIC`, `anon`, and `authenticated`. `service_role` has access. |
| `table_sessions.bill_no`, `table_sessions.bill_prefix` | Per-session sequential bill number and snapshotted prefix | Backfilled `1..n` per restaurant ordered by `(opened_at, id)` using `COALESCE(restaurant_profile.bill_prefix, 'SD')`. Both `NOT NULL`, `UNIQUE (restaurant_id, bill_no)`. |
| `assign_bill_no()` + `trg_table_sessions_assign_bill_no` | `BEFORE INSERT` trigger on `table_sessions` | `SECURITY DEFINER`, `SET search_path = public, pg_temp`. Atomically increments `bill_counters` (`INSERT ... ON CONFLICT DO UPDATE RETURNING last_no`) and snapshots `restaurant_profile.bill_prefix` (fallback `'SD'`). Lock order inside `place_order`: `restaurant_tables` → `restaurant_settings` → `bill_counters` (no reverse path exists, preventing deadlocks). Execute revoked from `PUBLIC`/`anon`/`authenticated`. |
| `bill_label(p_prefix text, p_no integer)` | Formats bill label (`SD-000123`) | `IMMUTABLE` SQL function matching `formatBillLabel` in `src/lib/bill/format.ts`. Granted to `authenticated`, `service_role`. |
| `admin_bill_detail(p_session_id uuid)` | Full receipt + history payload for authenticated members | `STABLE SECURITY DEFINER`, `SET search_path = public, pg_temp`. Checks `NOT_FOUND` then `is_member(restaurant_id)` (`FORBIDDEN`). Merges `lines` from counted orders (`status NOT IN ('cancelled','pending_approval')`), lists all `orders` for History, returns `totals` including `'no_charge'` when `bill_paise = 0`, excludes `customer_name` / `customer_phone`. Granted to `authenticated` only. |

**Verification checks:** Paste `supabase/tests/m14_checks.sql` into Supabase SQL Editor after running `011_bills.sql` (wrapped in `BEGIN ... ROLLBACK`). See `docs/bill-notes.md`.

---

## 12. History (Migration 012 — M15)

Added in `supabase/migrations/012_history.sql` (V2 F6). Does **not** modify any V1 or M14 object.

| Object | Purpose | Key Rules / Security |
| --- | --- | --- |
| `idx_table_sessions_restaurant_opened_at`, `idx_orders_restaurant_created_at` | Descending timestamp indexes scoped by `restaurant_id` | Powers fast business-day window scans (`IF NOT EXISTS`). |
| `history_window(p_restaurant_id, p_from, p_to)` | Internal helper returning `[win_start, win_end)` UTC + `business_day_start` | Validates `INVALID_RANGE` and `RANGE_TOO_LARGE` (> 366 days inclusive). Revoked from `PUBLIC`, `anon`, `authenticated`. |
| `history_sessions(...)` | Internal helper aggregating sessions strictly inside the window | Shared by bills list, bills totals, and daily summary. Validates `INVALID_FILTER` (including foreign `p_table_id`). Revoked from `PUBLIC`, `anon`, `authenticated`. |
| `admin_history_bills(...)` | Paginated bills list (`p_limit` 1–100, `p_offset` ≥ 0, `p_sort` `asc`/`desc`, optional `p_include_items`) | `STABLE SECURITY DEFINER`, `is_member` first (`FORBIDDEN`), granted to `authenticated` only. Never returns customer name/phone. |
| `admin_history_bills_totals(...)` | Single-row totals across all matching bills | Uses `history_sessions()` so list and totals cannot disagree. Invariant: `cash_total + upi_total = paid_total`. Granted to `authenticated` only. |
| `admin_history_orders(...)` | Paginated orders list (windowed by `orders.created_at`), newest first | `STABLE SECURITY DEFINER`, `is_member` first (`FORBIDDEN`), granted to `authenticated` only. |
| `admin_history_orders_totals(...)` | Single-row `matching_count`, `counted_count`, `counted_total_paise` | Excludes `cancelled` and `pending_approval` from counted values. Granted to `authenticated` only. |
| `admin_daily_summary(p_restaurant_id, p_from, p_to)` | One row per business day with ≥ 1 session, ascending | Uses `history_sessions()`, granted to `authenticated` only. |

**Error codes:** `FORBIDDEN`, `INVALID_RANGE`, `RANGE_TOO_LARGE`, `INVALID_FILTER`.

**Verification checks:** Paste `supabase/tests/m15_checks.sql` into Supabase SQL Editor after running `012_history.sql` (wrapped in `BEGIN ... ROLLBACK`). See `docs/history-notes.md`.


