# ScanDhaba — History Notes (M15)

Reference for `/admin/history`, Migration `012_history.sql`, filter meanings, business-day logic, acceptance-day verification, and speed testing.

## 1. Business-Day Rule

- All business days are computed in `Asia/Kolkata` using `restaurant_profile.business_day_start` (default `00:00`).
- Window for inclusive business dates `[from, to]`:
  - `start = (from + business_day_start) AT TIME ZONE 'Asia/Kolkata'`
  - `end   = ((to + 1 day) + business_day_start) AT TIME ZONE 'Asia/Kolkata'` (exclusive)
- Bills (`table_sessions`) match when `opened_at >= start AND opened_at < end`.
- Orders (`orders`) match when `created_at >= start AND created_at < end`.
- `business_date` of a bill = `((opened_at AT TIME ZONE 'Asia/Kolkata') - business_day_start)::date`.
- **Important:** Changing `business_day_start` in Settings changes which business day older bills appear under in History (and M16 exports). The underlying bills and timestamps are never mutated.
- Ranges are capped at 366 days inclusive (`RANGE_TOO_LARGE`).

## 2. Exact Filter Meanings

- **`status` (Bills tab):** `'all'`, `'open'`, or `'closed'` — filters `table_sessions.status`.
- **`status` (Orders tab):** `'all'`, `'pending_approval'`, `'new'`, `'preparing'`, `'served'`, or `'cancelled'` — filters `orders.status`.
- **`payment` (Bills tab):**
  - `'all'`: no payment filter.
  - `'paid'`: `payment_status = 'paid'`.
  - `'unpaid'`: `balance_paise > 0` (includes `part_paid`, **never** includes `no_charge`).
- **`method` (Bills tab):**
  - `'all'`: no method filter.
  - `'cash'`: at least one confirmed `cash` payment on the bill.
  - `'upi'`: at least one confirmed `upi_counter` or `upi_online` payment on the bill.
  - A mixed bill (both Cash and UPI confirmed) matches **both** `cash` and `upi`.
- **`table`:** optional table UUID belonging to the authenticated restaurant (foreign table UUIDs raise `INVALID_FILTER`).

## 3. Totals & Invariants

- Totals are **always** computed in PostgreSQL via `admin_history_bills_totals` and `admin_history_orders_totals` (never summed in the browser).
- `admin_history_bills` and `admin_history_bills_totals` both query `history_sessions(...)` so list and totals can never disagree.
- **Invariant:** `cash_total_paise + upi_total_paise = paid_total_paise`.
- Pending and rejected payments are never counted as paid.
- Cancelled and `pending_approval` orders are excluded from bill totals, `orders_count`, `items_count`, and `order_numbers`, and excluded from `counted_count` / `counted_total_paise` on the Orders tab.
- Customer names and phone numbers are never returned by any History RPC or rendered on `/admin/history`.

## 4. URL Query Parameters (Bookmarkable)

Route: `/admin/history`

| Param | Values | Default |
| --- | --- | --- |
| `tab` | `bills` \| `orders` | `bills` |
| `from` | `YYYY-MM-DD` | current business date (IST) |
| `to` | `YYYY-MM-DD` | current business date (IST) |
| `status` | bills: `all` \| `open` \| `closed`; orders: `all` \| `pending_approval` \| `new` \| `preparing` \| `served` \| `cancelled` | `all` |
| `payment` | `all` \| `paid` \| `unpaid` | `all` |
| `method` | `all` \| `cash` \| `upi` | `all` |
| `table` | active table UUID | `""` (all tables) |
| `page` | integer ≥ 1 (fixed page size 25) | `1` |

Invalid or missing values safely fall back to defaults and never crash.

## 5. Development Seed & ACCEPTANCE DAY

**WARNING:** Development only — never run in production. All scripts refuse to run unless `slug = 'demo-dhaba'` exists and never touch other restaurants.

- Demo seed (~30 closed sessions over 10 days, marked `customer_name = 'HISTORY_DEMO'`):
  - Run: `supabase/dev/seed_history_demo.sql` (idempotent; cleans its own previous rows first).
  - Cleanup: `supabase/dev/seed_history_demo_cleanup.sql`
- **ACCEPTANCE DAY:** `(today in IST business date) - 2 days`, between `12:00` and `15:00 IST`. Contains exactly 3 bills with `tax = 0` and `service = 0`:
  - Bill A: `₹500` (`50000` paise) paid in Cash
  - Bill B: `₹300` (`30000` paise) paid by UPI (`upi_online`)
  - Bill C: `₹200` (`20000` paise) unpaid (`closed_reason = 'forced'`)
  - Filtering that single date on `/admin/history` must show: **3 bills · Bills total ₹1,000 · Paid ₹800 · Cash ₹500 · UPI ₹300 · Unpaid ₹200**.

## 6. Performance Seed & Speed Testing

- Perf seed (5,000 closed sessions over 120 days, marked `customer_name = 'HISTORY_PERF'`):
  - Run: `supabase/dev/seed_history_perf.sql`
  - Cleanup: `supabase/dev/seed_history_perf_cleanup.sql`
- How to measure:
  1. Run `seed_history_perf.sql` in Supabase SQL Editor (dev only).
  2. In `/admin/history`, select **This month** and **Last 7 days** (and a full 120-day custom range) with DevTools **Network** tab open.
  3. Confirm initial page load and filter switches complete in under **2 seconds** (indexes `idx_table_sessions_restaurant_opened_at` and `idx_orders_restaurant_created_at` power the window scan).
  4. You can also inspect query timing in SQL Editor with `EXPLAIN ANALYZE SELECT * FROM public.admin_history_bills(...)` while impersonating an admin.
  5. Run `seed_history_perf_cleanup.sql` when done.
