# ScanDhaba — Order & Review Notes (M7)

Short reference for Screen 2 (`/r/[slug]/review`), `POST /api/public/orders`, and the pricing preview helper (`src/lib/pricing.ts`).

## 1. Public Order API Contract

`POST /api/public/orders` (`src/app/api/public/orders/route.ts`, server-only service-role client)

- **Content-Type:** `application/json` only (other types → `400 INVALID_REQUEST`).
- **Body size limit:** `20 KB` max (checked via both `Content-Length` header and actual UTF-8 byte length → `413 PAYLOAD_TOO_LARGE`).
- **Headers:** `Cache-Control: no-store`.
- **Rate limiting:** `TODO (M10)` — IP and token-based rate limiting and abuse protection.
- **Request body** (`placeOrderBodySchema` in `src/lib/validation/public.ts`):
  ```json
  {
    "slug": "demo-dhaba",
    "t": "<32-char hex qr_token>",
    "items": [
      { "menu_item_id": "<uuid>", "quantity": 2, "note": "Less spicy" }
    ],
    "note": "Serve naan hot",
    "customer_name": "Aarav",
    "customer_phone": "+91 98765 43210"
  }
  ```
  - `items`: `1..50` lines, `quantity` integer `1..20`, line `note` max `120` chars (trimmed, empty → `null`).
  - `note`: optional, max `300` chars.
  - `customer_name`: optional, max `60` chars.
  - `customer_phone`: optional, max `20` chars, regex `^[0-9+()\-\s]{7,20}$`.
  - **Duplicate line merge:** Server merges duplicate `menu_item_id` entries (sums `quantity`, keeps first non-empty `note`). If the merged quantity exceeds `20`, returns `400 INVALID_QUANTITY`.
  - **Never trusts browser prices, totals, or taxes.** Only item IDs, quantities, and notes are accepted.
- **Success (`200`)** (`PlaceOrderResponse` in `src/types/public.ts`):
  ```json
  {
    "order_no": 12,
    "status": "new",
    "subtotal_paise": 35000,
    "tax_paise": 1750,
    "service_paise": 0,
    "total_paise": 36750,
    "session": {
      "bill_paise": 36750,
      "paid_paise": 0,
      "balance_paise": 36750,
      "payment_status": "unpaid"
    }
  }
  ```
  Never returns `session_id`, `order_id`, `restaurant_id`, `table_id`, `qr_token`, or `upi_id`.

## 2. Error Mapping Table

Errors raised by `public.place_order()` (in `supabase/migrations/002_functions_views.sql`) and route checks map to stable JSON responses:

| Condition / DB Exception | HTTP | Response Body | UI Handling |
| --- | --- | --- | --- |
| Non-JSON, bad JSON, zod failure | `400` | `{ "error": "INVALID_REQUEST" }` | Friendly generic message |
| Body > 20 KB | `413` | `{ "error": "PAYLOAD_TOO_LARGE" }` | Friendly generic message |
| `EMPTY_ORDER` | `400` | `{ "error": "EMPTY_ORDER" }` | Friendly generic message |
| `TOO_MANY_LINES` | `400` | `{ "error": "TOO_MANY_LINES" }` | Friendly generic message |
| `INVALID_QUANTITY` (incl. merged > 20) | `400` | `{ "error": "INVALID_QUANTITY" }` | Friendly generic message |
| `INVALID_TABLE` | `404` | `{ "error": "INVALID_TABLE" }` | Clears stored token, shows invalid QR full-page state |
| `ORDERING_PAUSED` | `409` | `{ "error": "ORDERING_PAUSED" }` | Shows paused banner, disables button, refetches menu |
| `ITEM_UNAVAILABLE` | `409` | `{ "error": "ITEM_UNAVAILABLE", "item_ids": [...] }` | Lists unavailable dishes, `"Remove and continue"` removes them & refetches menu |
| Unknown DB / runtime error | `500` | `{ "error": "SERVER_ERROR" }` | `"Something went wrong. Please try again in a moment."` |
| Network failure / 15s timeout | — | *(client)* | **No auto-retry, cart kept.** Shows warning with `"View order status"` and `"Try again"` |

`ITEM_UNAVAILABLE` parses `error.details` defensively as a JSON array of strings; if parsing fails, returns `item_ids: []`. Unexpected server errors are logged without `qr_token` or personal info.

## 3. Place Order Pre-Check & Safety Rules

1. **Double-tap lock:** Uses both `submitLockRef` (synchronous) and `submitting` state so rapid double-taps cannot send two requests.
2. **Pre-check refetch:** Before posting, Screen 2 silently calls `GET /api/public/menu` and compares against what the customer saw:
   - If ordering is now paused → stops and displays the paused message.
   - If any item became unavailable/removed, any item's `price_paise` changed, or any quantity was clamped → **stops without submitting**, reconciles the cart, and shows `"A few things changed. Please check your order and place it again."` listing removed item names.
   - If the pre-check itself fails due to a network error → stops and shows the unknown/connection panel without clearing the cart.
3. **Success handoff (temporary for M7):** Clears cart (state + `localStorage`), saves `{ order_no, status, total_paise, placedAt }` in `sessionStorage` (`src/lib/customer/orderResult.ts`), and navigates via `router.replace()` to `/r/[slug]/status?t=...`. **TODO (M9):** replace with live `GET /api/public/session` polling.
4. **Optional contact memory:** Name and phone (collapsed by default) are remembered in `localStorage` per slug (`scandhaba_contact:{slug}`) wrapped in `try/catch`.

## 4. Pricing Preview Examples (`src/lib/pricing.ts`)

`computePricing()` is strictly a **preview**; `public.place_order()` calculates the final stored amounts.

To match PostgreSQL `numeric` round-half-up with **zero floating-point drift**, percents are converted to integer hundredths of a percent (`pH = Math.round(Number(percent) * 100)`) and computed via `BigInt`:

- `mulDivRoundHalfUp(a, b, denom) = Number((BigInt(2) * BigInt(a) * BigInt(b) + BigInt(denom)) / (BigInt(2) * BigInt(denom)))`
- `servicePaise = mulDivRoundHalfUp(subtotalPaise, serviceH, 10000)`
- If `taxEnabled && !pricesIncludeTax`: `taxPaise = mulDivRoundHalfUp(subtotalPaise, taxH, 10000)`, `totalPaise = subtotalPaise + taxPaise + servicePaise`
- If `taxEnabled && pricesIncludeTax`: `taxPaise = mulDivRoundHalfUp(subtotalPaise, taxH, 10000 + taxH)` (informational only), `totalPaise = subtotalPaise + servicePaise`
- If `!taxEnabled`: `taxPaise = 0`, `totalPaise = subtotalPaise + servicePaise`

| Subtotal (paise) | Tax Enabled | Tax % | Inclusive? | Service % | Service (paise) | Tax (paise) | Total (paise) | Notes |
| ---: | :---: | ---: | :---: | ---: | ---: | ---: | ---: | --- |
| `35000` (₹350) | Yes | `5` | No | `0` | `0` | `1750` (₹17.50) | `36750` (₹367.50) | Exact added tax |
| `10000` (₹100) | Yes | `5` | Yes | `0` | `0` | `476` (₹4.76) | `10000` (₹100) | `10000 × 500 / 10500 = 476.19 → 476` |
| `45000` (₹450) | Yes | `5` | No | `10` | `4500` (₹45) | `2250` (₹22.50) | `51750` (₹517.50) | Both tax & service on subtotal |
| `10000` (₹100) | No | `5` | No | `0` | `0` | `0` | `10000` (₹100) | Tax disabled |
| `1010` (₹10.10) | Yes | `5` | No | `0` | `0` | `51` (₹0.51) | `1061` (₹10.61) | `1010 × 500 / 10000 = 50.5 → 51` (half up) |
| `10000` (₹100) | Yes | `18` | Yes | `5` | `500` (₹5) | `1525` (₹15.25) | `10500` (₹105) | `10000 × 1800 / 11800 = 1525.42 → 1525` |
| `10000` (₹100) | Yes | `2.5` | No | `1.25` | `125` (₹1.25) | `250` (₹2.50) | `10375` (₹103.75) | Fractional `numeric(5,2)` percents |

Notice that for `prices_include_tax = true`, the formula `subtotal - subtotal / (1 + tax_percent/100)` simplifies algebraically to `subtotal × tax_percent / (100 + tax_percent) = subtotal × taxH / (10000 + taxH)`, matching PostgreSQL `round(numeric, 0)` (half away from zero = half up for non-negative values).
