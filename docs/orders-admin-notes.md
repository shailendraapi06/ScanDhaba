# ScanDhaba — Admin Orders Notes (M8)

Short reference for the live table-wise Admin Orders screen (`/admin`).

## 1. Security & Data Mutations

- Admin code uses **only** session-bound Supabase clients (`createSupabaseServerClient` in Server Components / Actions, `createSupabaseBrowserClient` for Realtime & refetches). `service_role` is never imported.
- Every state change goes through the four `SECURITY DEFINER` database functions added in `supabase/migrations/007_admin_order_functions.sql` (`is_member()` checked, rows locked session-first then order/payment):
  - `admin_set_order_status`
  - `admin_record_payment`
  - `admin_resolve_payment`
  - `admin_close_session`
- Never update `orders`, `payments`, or `table_sessions` status directly from the UI.

## 2. Card Rules & Ordering

- **One card = one open `table_sessions` row.**
- Orders inside a card are listed chronologically (`#order_no`, time, status chip, items `qty × name`, line notes, order note). Cancelled orders are struck through, muted, and excluded from `bill_paise`.
- **Order actions:**
  - `pending_approval` → `Approve` (→ `new`) or `Reject` (→ `cancelled`, with confirm).
  - `new` → `Start Preparing` (→ `preparing`) or `Cancel` (with confirm).
  - `preparing` → `Mark Served` (→ `served`) or `Cancel` (with confirm).
  - `served` and `cancelled` are final.
- **Attention highlight:** Any card with `new` or `pending_approval` orders gets an amber border and pulsing badge (`NEW` / `APPROVE`, respecting `prefers-reduced-motion`).
- **Sorting:** Cards needing attention (`pending_approval`, `new`, or `has_pending_payment`) appear first, then by most recent activity.
- **Long-open reminder:** Sessions open for 4+ hours show an `"Open for 4h+"` tag.

## 3. Summary Strip Definitions

- **Active Tables:** Count of `table_sessions` with `status = 'open'`.
- **Unpaid Amount:** Sum of `balance_paise` across open sessions.
- **Today's Total:** Sum of `total_paise` of orders created since midnight (`00:00:00+05:30`) in **`Asia/Kolkata`**, excluding `cancelled` and `pending_approval` (includes closed sessions).

## 4. Filter Chip Meanings

| Chip | Meaning |
| --- | --- |
| `All` | All open table cards |
| `Unpaid` | `payment_status` is `unpaid` or `part_paid` |
| `Preparing` | Card has **at least one** order in `pending_approval`, `new`, or `preparing` |
| `Served` | Card has **no** orders in `pending_approval`, `new`, or `preparing` and **at least one** `served` order |

*(Note: `"Preparing"` intentionally covers all not-yet-served orders so nothing waiting for approval or newly placed is hidden during service.)*

## 5. Realtime, Polling & Notifications

- Subscribes to `postgres_changes` on `orders`, `payments`, and `table_sessions` filtered by `restaurant_id=eq.{id}`.
- On any event, refetches the full board via `fetchOrdersBoard()` (debounced `300ms`) rather than patching payloads.
- Connection pill shows `"Live"` when subscribed or `"Reconnecting..."` otherwise.
- Polling fallback: every `10s` when not subscribed, plus a `60s` safety-net poll when live (only while tab is visible).
- Also refetches immediately on `visibilitychange` (returning to visible) and browser `online` events.
- **New-order alert:** Compares unhandled (`new` / `pending_approval`) order IDs against previous fetch (ignores initial load). On arrival: plays a Web Audio two-tone beep (if `sound_alerts` is on, unlocked, and unmuted), prefixes `document.title` with `(N) New orders | ScanDhaba`, and shows toast `"New order from Table X"`.

## 6. Sound Alert Behaviour

- Uses Web Audio API (no external audio files or libraries).
- Because browsers block autoplay until a user gesture, shows an **`Enable sound`** button once per visit when `sound_alerts` is enabled in Settings. After tapping, toggles into a mute/unmute bell button (`localStorage` key `scandhaba_admin_sound_muted`, wrapped in `try/catch`).

## 7. Error Code Mapping (`src/lib/admin/orderErrors.ts`)

| Code | Plain-Language Message |
| --- | --- |
| `FORBIDDEN` | You do not have permission to update this restaurant's orders. |
| `NOT_FOUND` | This order or table could not be found. Please refresh. |
| `STALE` | This order was just updated by someone else. The screen has been refreshed. |
| `INVALID_STATUS` | Invalid order status requested. |
| `INVALID_TRANSITION` | This order cannot move to that status right now. The screen has been refreshed. |
| `INVALID_METHOD` | Invalid payment method selected. |
| `INVALID_AMOUNT` | Please enter a valid payment amount greater than ₹0. |
| `INVALID_ACTION` | Invalid payment action requested. |
| `SESSION_CLOSED` | This table is already closed. |
| `AMOUNT_EXCEEDS_BALANCE` | Payment amount cannot be more than the balance due. |
| `NOTHING_DUE` | There is no balance due on this table. |
| `ORDERS_NOT_SERVED` | Some orders are not served or cancelled yet. Serve them first or use Close anyway. |
| `PENDING_PAYMENT` | A customer UPI payment is still waiting for verification. Confirm or reject it first. |
| `NOT_PAID` | This table still has an unpaid balance. Collect payment first or use Close anyway. |
| `ALREADY_RESOLVED` | This payment was already handled. |
| `ALREADY_CLOSED` | This table is already closed. |
| `INVALID_REQUEST` | Please check your input and try again. |
| `UNKNOWN` | Something went wrong. Please try again. |
