# ScanDhaba — Customer Menu Notes (M6)

Short reference for the public customer menu (`GET /api/public/menu` and `/r/[slug]`).

## 1. Security Boundary

- Customer code **never** imports the browser Supabase client (`src/lib/supabase/browser.ts`) or uses Realtime.
- All customer reads go through Next.js route handlers under `/api/public/*`, which use `src/lib/supabase/service.ts` on the server only.
- `GET /api/public/menu` never returns `qr_token`, `upi_id`, `restaurant_id`, `table_id`, or `session_id`, and never logs the token.
- Response header: `Cache-Control: no-store` so out-of-stock toggles show immediately.

## 2. Public Menu API Contract

`GET /api/public/menu?slug={slug}&t={qr_token}`

- Query validation (`src/lib/validation/public.ts`):
  - `slug`: `^[a-z0-9]+(-[a-z0-9]+)*$`, max 60 chars.
  - `t`: `^[A-Za-z0-9]{24,64}$`.
- Missing/inactive restaurant, invalid query, or mismatched/inactive table token all return HTTP `404` with the same generic JSON body:
  ```json
  { "error": "INVALID_TABLE" }
  ```
- Success (`200`) JSON shape (`src/types/public.ts` → `PublicMenuResponse`):
  ```json
  {
    "restaurant": { "name": "...", "slug": "...", "logo_url": null },
    "table": { "label": "Table 5" },
    "settings": {
      "accept_orders": true,
      "online_payment_enabled": true,
      "counter_payment_enabled": true,
      "tax_enabled": false,
      "tax_percent": 0,
      "prices_include_tax": false,
      "service_charge_percent": 0,
      "require_approval": false
    },
    "categories": [{ "id": "...", "name": "...", "sort_order": 1 }],
    "items": [{
      "id": "...", "category_id": "...", "name": "...", "description": null,
      "price_paise": 18000, "image_url": null, "is_veg": true,
      "is_popular": false, "is_available": true, "sort_order": 1
    }],
    "session": null
  }
  ```
- Only categories with at least one non-archived item are returned.
- Unavailable items (`is_available = false`) are included so the UI renders them muted as `"Out of stock"`.
- `session` is `null` or `{ bill_paise, paid_paise, balance_paise, payment_status }`.
- Rate limiting is noted as a `TODO (M10)` inside the route handler.

## 3. Token & URL Handling

- Helper: `src/lib/customer/token.ts` (key `scandhaba_token:{slug}`, wrapped in `try/catch` for private browsing).
- If `?t=` is present in the URL, it is saved to `localStorage` and kept in the URL.
- If `?t=` is missing from the URL, falls back to `localStorage` and calls `router.replace()` (no scroll) to restore `?t=` in the URL.
- If `GET /api/public/menu` returns `404 INVALID_TABLE`, the stored token for that slug is cleared.
- Internal links to `/r/{slug}/review` and `/r/{slug}/status` always preserve `?t=` via `src/lib/customer/links.ts`.

## 4. Cart Rules

- Provided by `CartProvider` (`src/components/customer/CartProvider.tsx`) mounted in `src/app/r/[slug]/layout.tsx` so Screen 1 and Screen 2 share state.
- Persisted to `localStorage` under `scandhaba_cart:{slug}` with `try/catch`.
- One line per item: `{ menu_item_id, quantity, note }`.
- Limits: quantity clamped to `1..20`, max `50` lines, note max `120` chars.
- Reconciled against latest menu items on every successful fetch (and after hydration):
  - Removes items that no longer exist or are `is_available = false`.
  - Shows a dismissible notice when items are removed.
- Cart bar and Cart bottom sheet show **subtotal only** (integer paise from latest menu prices). `"Taxes are added at checkout"` appears only when `settings.tax_enabled && !settings.prices_include_tax`.
- Prices in the cart are a preview only; server recalculates everything when orders are placed in M7.

## 5. Screen 1 States

- Missing token → `"Please scan the QR code on your table"` (no API call).
- Invalid token (`404`) → `"This QR code is not valid. Please scan the QR code on your table again or ask the staff."`
- Loading → `MenuSkeleton`.
- Network/server error → Friendly message + `Retry` button.
- Empty menu → `"The menu is not ready yet"`.
- No search match → `"No matching dishes"` + `Clear search`.
- Ordering paused (`accept_orders = false`) → Warning banner, ADD/stepper disabled, cart bar hidden.
- Active open session → Green banner showing current bill amount + `View order` link to `/r/{slug}/status?t=...`.
- Visibility refresh → Re-fetches menu silently when tab returns to visible after being hidden for more than 60 seconds.

---

*Note (M7 update):* Menu state and token resolution are now shared between Screen 1 and Screen 2 via `MenuProvider` (`src/lib/customer/useMenu.tsx`) mounted in `src/app/r/[slug]/layout.tsx`. See `docs/order-notes.md` for Screen 2 and `POST /api/public/orders`.

*Note (M9 update):* Table/token lookup is now centralized in `src/lib/public/resolveTable.ts` (reused by `menu`, `session`, and `upi-claim` endpoints). Screen 3 (`/r/[slug]/status`) is live with 5s polling, bill summary, and UPI claim flow — see `docs/payment-notes.md`.

*Note (M14 update):* `GET /api/public/session` now includes `session.bill` (`label`, `opened_at`, `cash_paise`, `upi_paise`, and `restaurant: { name, address, phone, logo_url, gstin, fssai, bill_footer, tax_label, show_gst_split, tax_percent }`) when an open session exists. `gstin` and `fssai` are exposed **only** inside `session.bill` of `/api/public/session` (never on `/api/public/menu` or the public website). On `/r/[slug]/status`, the `Download bill` button appears on the Bill card **only when `payment_status === "paid"`**, and the last paid bill snapshot is kept in memory while the page stays open so the thank-you screen after table close still offers `Download bill` (without `"Provisional bill"`). See `docs/bill-notes.md`.

