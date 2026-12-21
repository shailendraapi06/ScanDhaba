# ScanDhaba: Technical Requirements Document (TRD)

Version 1.0 | Companion to the ScanDhaba PRD | Source of truth for HOW we build. Terms (Table, Table session, Order, Bill, Payment, Admin card) mean exactly what the PRD says.

## 1. Purpose and ground rules

This document tells the developer or the AI coding tool exactly what to build, so no two parts of the system disagree.

- If a chat prompt, a screenshot or an older plan disagrees with this TRD, the TRD wins. Ask before deviating.
- Build one module at a time, in the order of section 14. Test each before starting the next.
- Keep it simple. Do not add libraries, tables or features that are not listed here.

## 2. Technology stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js (App Router, TypeScript) | One project for customer app, admin app and API |
| Styling | Tailwind CSS, shadcn/ui for admin components | Fast, consistent, mobile-first |
| Database | Supabase PostgreSQL | Relational data fits orders and tables |
| Auth | Supabase Auth (email and password) | Admin login only; customers never log in |
| Realtime | Supabase Realtime | Live orders in admin |
| File storage | Supabase Storage | Menu photos and logos |
| Hosting | Vercel (app), Supabase (data) | Simple deploys; separate dev and prod projects |
| QR and PDF | `qrcode` library and `pdf-lib` or `jspdf` | Client-side generation, no server load |
| Payments | Phase 1 manual and UPI link; Phase 3 Razorpay or Cashfree | See section 10 |

MongoDB, Express and a separate backend server are NOT used.

## 3. Architecture

- **Customer app** (public, no login) talks only to Next.js route handlers under `/api/public/*`. These run on the server and use the Supabase service-role key. The browser never gets direct database access.
- **Admin app** (logged in) uses the Supabase client with the admin’s session. Row Level Security (RLS) limits every query to the admin’s own restaurant. Business actions (status changes, payments, closing a table) go through `/api/admin/*` route handlers or Postgres functions so rules are enforced in one place.
- **Database** is the single source of truth. Totals, payment status and prices are always computed on the server.

## 4. Multi-tenancy and authentication

- Every business table has `restaurant_id`. No query ever runs without it.
- `restaurant_members` links a Supabase user to a restaurant (role: owner or staff). MVP treats both roles the same; the column exists for the future.
- A SQL helper `is_member(restaurant_id)` returns true if the logged-in user belongs to that restaurant. All RLS policies use it.
- Anonymous users have NO direct table access. They can only use the public API.
- Onboarding a restaurant in MVP: the platform owner creates the restaurant row, the admin user (in Supabase Auth) and the membership row using a seed script. Self-signup comes in Phase 3.

## 5. URLs and routing

**Customer**

- QR link format: `https://APP_DOMAIN/r/{slug}?t={qr_token}`. The token is a random string of at least 24 characters, unique per table. A bare table number is never used.
- `/r/[slug]` is Screen 1 (Menu, with cart and item bottom sheets).
- `/r/[slug]/review` is Screen 2 (Review and place order).
- `/r/[slug]/status` is Screen 3 (Status, bill and payment).
- On first load the app stores the token for that slug in localStorage and keeps it in the URL query so refresh and sharing work.

**Admin**

- `/admin/login`, `/admin` (Orders), `/admin/menu`, `/admin/qr`, `/admin/settings`. Middleware redirects to login if there is no session.

**Suggested folder structure**

```
src/app/r/[slug]/page.tsx, review/page.tsx, status/page.tsx
src/app/admin/login, page.tsx (orders), menu, qr, settings
src/app/api/public/..., src/app/api/admin/..., src/app/api/webhooks/...
src/lib/supabase/{browser,server,service}.ts
src/lib/{money,pricing,status}.ts
supabase/migrations/*.sql
```

## 6. Data model

All ids are `uuid`. All tables have `created_at`. Money is stored as integer paise (Rs 180.50 is 18050); never floats.

- **restaurants**: `id`, `name`, `slug` (unique), `logo_url`, `phone`, `address`, `is_active`.
- **restaurant\_members**: `id`, `restaurant_id`, `user_id`, `role`. Unique on `(restaurant_id, user_id)`.
- **restaurant\_settings** (one row per restaurant): `restaurant_id`, `upi_id`, `online_payment_enabled`, `counter_payment_enabled`, `tax_enabled`, `tax_percent`, `prices_include_tax`, `service_charge_percent`, `accept_orders`, `require_approval`, `sound_alerts`.
- **restaurant\_tables**: `id`, `restaurant_id`, `label`, `qr_token` (unique), `sort_order`, `is_active`.
- **menu\_categories**: `id`, `restaurant_id`, `name`, `sort_order`.
- **menu\_items**: `id`, `restaurant_id`, `category_id`, `name`, `description`, `price_paise`, `image_url`, `is_veg`, `is_popular`, `is_available`, `is_archived`, `sort_order`.
- **table\_sessions**: `id`, `restaurant_id`, `table_id`, `status` (open or closed), `opened_at`, `closed_at`, `closed_reason`, `customer_name`, `customer_phone`. A partial unique index allows only ONE open session per `table_id`.
- **orders**: `id`, `restaurant_id`, `session_id`, `order_no` (running number per restaurant), `status`, `note`, `subtotal_paise`, `tax_paise`, `service_paise`, `total_paise`, `updated_at`.
- **order\_items**: `id`, `order_id`, `menu_item_id`, `name_snapshot`, `unit_price_paise`, `quantity`, `note`. The name and price are copied at order time.
- **payments**: `id`, `restaurant_id`, `session_id`, `amount_paise`, `method`, `status`, `gateway_ref` (unique when present), `created_by`, `confirmed_at`.

**Derived values (SQL view `session_summary`, never stored by hand)**

- `bill_paise` = sum of `total_paise` of orders in the session whose status is not cancelled and not pending approval or rejected.
- `paid_paise` = sum of payments with status confirmed.
- `balance_paise` = `bill_paise` minus `paid_paise`, minimum 0.
- `payment_status`: unpaid if `paid_paise` is 0 and bill is above 0; part\_paid if paid is above 0 and below bill; paid if paid is at least bill.
- `has_pending_payment`: true if any payment is pending (customer claimed UPI payment).

Required indexes: `orders(restaurant_id, session_id)`, `table_sessions(restaurant_id, status)`, `payments(session_id)`, `menu_items(restaurant_id, category_id)`, and unique `restaurant_tables(qr_token)`.

## 7. Status values (enums)

| Entity | Values | Allowed moves |
| --- | --- | --- |
| order.status | pending\_approval, new, preparing, served, cancelled | pending\_approval to new or cancelled; new to preparing or cancelled; preparing to served or cancelled; served is final |
| session.status | open, closed | open to closed only |
| payment.status | pending, confirmed, rejected | pending to confirmed or rejected; confirmed is final |
| payment.method | cash, upi\_counter, upi\_online | none |

Orders start as `pending_approval` only if `require_approval` is on; otherwise as `new`. Invalid moves must be rejected on the server.

## 8. Pricing and tax rules

- `subtotal` = sum of `quantity x price_paise` of the order lines.
- Service charge = rounded `subtotal x service_charge_percent / 100`.
- If `tax_enabled` and prices are NOT tax-inclusive: tax = rounded `subtotal x tax_percent / 100`, and `total = subtotal + tax + service`.
- If prices ARE tax-inclusive: tax shown on the bill is `subtotal - subtotal / (1 + tax_percent/100)` (informational), and `total = subtotal + service`.
- Rounding: round half up to whole paise, per order. Tax and service are saved on the order, so later setting changes never alter past orders.
- The customer app may show a preview total, but the server recalculates and the server value is final.

## 9. API specification

**Public API (token-checked, service-role on the server)**

| Endpoint | Purpose |
| --- | --- |
| GET `/api/public/menu` (slug, t) | Validates slug and token. Returns restaurant info, table label, categories, available items, flags (accept\_orders, payment options) and the open session summary if any |
| POST `/api/public/orders` | Body: slug, t, items (menu\_item\_id, quantity, note), order note, optional name or phone. Runs the `place_order` function (below) |
| GET `/api/public/session` (slug, t) | Current open session with orders, statuses, bill, paid, balance, payment status |
| POST `/api/public/payments/upi-claim` | Customer tapped I have paid. Creates a pending `upi_online` payment for the balance |

**place\_order (one Postgres function, one transaction)**

1. Check restaurant is active, `accept_orders` is on, table token is valid and table is active.
2. Load all requested items from the database; reject items that are unavailable, archived or not in this restaurant; limit quantity per line to 1..20 and lines to 50.
3. Find the open session for the table or create one (safe against two people ordering at once).
4. Calculate subtotal, tax, service and total (section 8), assign `order_no`, insert order and order lines with name and price snapshots.
5. Return the session summary. Return a clear error code when something fails (ITEM\_UNAVAILABLE, ORDERING\_PAUSED, INVALID\_TABLE).

**Admin API (requires login, checks `is_member`)**

| Endpoint | Purpose |
| --- | --- |
| POST `/api/admin/orders/[id]/status` | Move one order to the next allowed status or cancel it |
| POST `/api/admin/payments` | Record a payment (cash or upi\_counter), default amount equals balance due |
| POST `/api/admin/payments/[id]/confirm` or `/reject` | Resolve a pending customer UPI claim |
| POST `/api/admin/sessions/[id]/close` | Close table if paid and all orders served or cancelled; a `force` flag with confirmation closes anyway and records the reason |
| POST `/api/admin/tables/generate` | Create tables Table 1..N for a count; adds only the missing ones |
| POST `/api/admin/tables/[id]/regenerate-qr` | New `qr_token`, old link stops working |

Menu, categories, settings and table renaming use normal Supabase client calls protected by RLS. Deleting a menu item that has order history sets `is_archived = true` instead of deleting the row.

The admin card shows a next-step button on each order block (Start Preparing, then Mark Served), so staff always act on the exact order they see.

## 10. Payments

**Phase 1 (MVP)**

- Pay at counter: staff taps Mark as Paid and chooses Cash or UPI at counter. A confirmed payment is saved immediately.
- Online UPI: the app builds a link `upi://pay?pa={upi_id}&pn={restaurant name}&am={balance}&cu=INR&tn={table label}` and opens it. This opens the customer’s UPI app on most Android phones. As a fallback the screen shows the UPI ID with a Copy button.
- A UPI link cannot tell our server that the payment succeeded. So after paying, the customer taps I have paid, which creates a `pending` payment. The admin card shows Customer says paid, please verify. Staff checks their UPI app and confirms or rejects.
- Test the UPI link on real Android and iPhone devices before launch; behaviour differs between UPI apps.

**Phase 3 (gateway)**

- The server creates a gateway payment for the exact balance due (never trusts an amount from the browser).
- Webhook `/api/webhooks/{gateway}` verifies the signature, is idempotent through the unique `gateway_ref`, and inserts a confirmed payment. The manual confirm flow stays as a fallback.
- Gateway keys and webhook secret stay in server-only environment variables. Check current gateway fees and UPI pricing before choosing.

## 11. Realtime and notifications

- **Admin**: subscribes to changes on `orders`, `payments` and `table_sessions` for its `restaurant_id`. RLS applies to these subscriptions. On reconnect the page re-fetches everything so no order is missed.
- **Customer**: polls `GET /api/public/session` every 5 seconds while the status page is visible (pause when the tab is hidden). The customer is never subscribed directly to database tables.
- **Sound alert**: browsers only allow audio after a tap, so the Orders screen shows an Enable sound button once per visit.
- **Phone limitation**: a phone browser may pause a background tab. MVP relies on the screen staying on with the page open, plus a tab-title badge for new orders. Phase 2 adds a PWA with web push so alerts work with the screen off (on iPhone this needs the app added to the home screen).

## 12. Security

- Row Level Security enabled on every table. Anonymous role has no policies (no access). Members can access only rows with their `restaurant_id`.
- Service-role key is used only in server code and never exposed to the browser. Environment files are never committed.
- Prices, totals and payment status are computed only on the server or in the database.
- Public endpoints validate input with a schema library (such as zod), limit request size, and apply rate limits: for example no more than 10 orders per 10 minutes per table token and per IP.
- Optional approval mode (`require_approval`) lets the restaurant stop fake or prank orders.
- A customer can only read the session of the table whose token they hold.
- Storage: menu images are public to read but only members can write inside their own `restaurant_id` folder. Images are compressed on the client to about 1000px wide WebP before upload.
- Admin actions use optimistic checks (compare `updated_at`) so two staff phones cannot overwrite each other’s status change.

## 13. Frontend requirements

- Mobile-first for both apps. Admin uses a bottom navigation on phone and a slim sidebar on desktop; the cards grid changes from 1 column to 3 or 4 columns.
- Customer cart is kept in React state and mirrored to localStorage per restaurant and table.
- Loading uses skeletons; every failed request shows a plain message with a Retry button.
- Use `next/image` for menu photos with lazy loading. Menu data is fetched fresh on each visit (no long caching), because out-of-stock toggles must show quickly.
- Money is always formatted from paise with one helper in `src/lib/money.ts`. Currency is INR.
- Follow the Stitch screenshots in `/design` for layout and colours (orange #F97316, charcoal #1F2937, background off-white).

## 14. Build order (modules)

- **M1 Scaffold**: Next.js, Tailwind, Supabase clients, environment variables, health check.
- **M2 Database**: migrations for all tables, indexes, views, RLS, `place_order` function, storage bucket, seed data for one demo restaurant.
- **M3 Admin auth and Settings**: login, route protection, settings page.
- **M4 Menu management**: categories, items, images, stock toggle, inline price edit.
- **M5 QR Codes**: generate tables, QR images, download and print, PDF.
- **M6 Customer Menu (Screen 1)**: public menu API, cart, bottom sheets.
- **M7 Review and place order (Screen 2)**: order API, error handling.
- **M8 Admin Orders**: table cards, realtime, order status buttons, Mark as Paid, close table.
- **M9 Customer Status and Pay (Screen 3)**: session polling, UPI link, I have paid, add more items.
- **M10 Hardening**: rate limits, security review, mobile testing on real phones, deploy, pilot.
- **Phase 2 and 3** items follow after the pilot.

## 15. Environment variables

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (safe for browser)
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `NEXT_PUBLIC_APP_URL` (used in QR links)
- Phase 3 only: gateway key id, key secret, webhook secret (server only)

Use separate Supabase projects for development and production. Enable database backups on the production project.

## 16. Testing and acceptance checklist

- Scan a table QR on a real phone: menu loads in under 3 seconds on 4G.
- Add items, place an order: it appears on the admin card within 2 seconds, with the correct table, items, total and Unpaid badge.
- Second order from the same table joins the same card and the bill increases.
- Mark as Paid (Cash) turns the card to Paid; then ordering one more item changes it to Part paid with the right balance.
- Customer taps I have paid: admin sees the verify chip; Confirm makes it Paid on both screens.
- Out-of-stock item cannot be ordered; price change affects new orders only.
- A wrong or old QR token is refused; regenerating a QR kills the old link.
- Accept orders off blocks ordering. Approval mode holds orders until staff approves.
- Restaurant A can never see restaurant B’s data (test with two demo restaurants).
- Close Table works only under the rules in the PRD; the next scan starts a fresh session.
- Admin screens are usable with one hand on a 390px phone and on a 1440px laptop.

## 17. Decisions that override earlier chat suggestions

- QR link uses `/r/{slug}?t={qr_token}`, not `/menu?table=5`.
- Customers do not write to the database through RLS. All customer actions go through the server API.
- A `table_sessions` table is added so one table equals one running bill and one admin card.
- Money is stored as integer paise; payment status is derived, not typed.
- Customer status uses polling; Realtime is for the admin app only.
- The first version has manual payment confirmation; automatic Paid arrives with the gateway in Phase 3.
- Supabase is the database choice; the MongoDB or MERN option is dropped.

## 18. Risks and how we handle them

| Risk | Handling |
| --- | --- |
| Admin phone sleeps and misses orders | Sound plus title badge in MVP; PWA push in Phase 2 |
| UPI link behaves differently across apps | Fallback UPI ID with Copy; real device tests; staff verify step |
| Fake or prank orders | Secret table token, rate limit, optional approval mode, regenerate QR |
| Staff forget to close tables | Cards open for over 4 hours show a gentle reminder tag |
| Slow restaurant internet | Compressed images, small API responses, retry buttons |
| AI-generated code drifts from the plan | CLAUDE.md points to this TRD and the PRD; build one module at a time and commit after each |
