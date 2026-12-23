# ScanDhaba — Payment Notes (M9)

Reference for the MVP UPI payment deep link, customer "I have paid" claim flow, and public session status API.

## 1. MVP Payment Model (No Payment Gateway)

- Customers pay directly to the restaurant's own UPI ID (`restaurant_settings.upi_id`) using any installed UPI app (GPay, PhonePe, Paytm, BHIM, etc.).
- Because there is **no payment gateway webhook** in the MVP, ScanDhaba **never** auto-marks a bill as paid when a customer taps the UPI link or taps `"I have paid"`.
- Tapping `"I have paid"` inserts a `pending` row in `payments` (`method = 'upi_online'`, `status = 'pending'`, `amount_paise = balance_paise`, `created_by = NULL`).
- The restaurant owner/staff verifies the credit in their own bank/UPI app and clicks **Confirm** or **Reject** on `/admin` (powered by `admin_resolve_payment` from M8).
- **Privacy rule:** The restaurant's `upi_id` is returned **only** by `GET /api/public/session` inside the `upi` object, and **only** when `online_payment_enabled` is `true`, `upi_id` is non-empty, an open session exists, and `balance_paise > 0`. It is never returned from `/api/public/menu`, `/api/public/orders`, or `/api/public/payments/upi-claim`.

## 2. UPI Deep Link Format

Helper: `src/lib/payments/upiLink.ts` (`buildUpiPayLink`). Built strictly on the server using the database `balance_paise` (never a client-supplied amount).

```text
upi://pay?pa={upi_id}&pn={restaurant_name}&am={rupees_2_dec}&cu=INR&tn={ascii_note}
```

Rules:
- Every parameter value is passed through `encodeURIComponent`.
- `pa`: trimmed `restaurant_settings.upi_id`.
- `pn`: trimmed `restaurants.name`, max 40 chars (falls back to `"Restaurant"`).
- `am`: `balance_paise / 100` formatted with 2 decimals (e.g. `47300` → `"473.00"`).
- `cu`: fixed `INR`.
- `tn`: plain ASCII only, collapsed spaces, max 30 chars (falls back to `"Bill payment"`). In `/api/public/session`, passed as `table.label` (e.g. `"Table 5"`).

### Worked Examples

| `upiId` | `restaurantName` | `amountPaise` | `note` | Output |
| --- | --- | --- | --- | --- |
| `demo@upi` | `Demo Dhaba` | `36750` | `Table 5` | `upi://pay?pa=demo%40upi&pn=Demo%20Dhaba&am=367.50&cu=INR&tn=Table%205` |
| `cafe.name@okicici` | `Chai & Snacks` | `12000` | `AC Table 10` | `upi://pay?pa=cafe.name%40okicici&pn=Chai%20%26%20Snacks&am=120.00&cu=INR&tn=AC%20Table%2010` |

## 3. Database Function: `claim_upi_payment`

Defined in `supabase/migrations/008_claim_upi_payment.sql` (`SECURITY DEFINER`, `SET search_path = public, pg_temp`). Executable by `service_role` only (`PUBLIC`, `anon`, and `authenticated` revoked).

Steps inside one transaction:
1. Validate active restaurant (`slug`) and active table (`qr_token`) → else `INVALID_TABLE`.
2. Find and lock (`FOR UPDATE`) the table's `open` session → else `NO_OPEN_SESSION`.
3. Read `restaurant_settings`: require `online_payment_enabled = true` and non-empty `upi_id` → else `ONLINE_PAYMENT_DISABLED`.
4. Read `session_summary.balance_paise`: require `> 0` → else `NOTHING_DUE`.
5. If a `upi_online` payment with `status = 'pending'` already exists for the session, do **not** insert a duplicate; return `{ already_pending: true, amount_paise }`.
6. If the session already has `5` or more `upi_online` payments with `status = 'rejected'`, raise `TOO_MANY_CLAIMS`.
7. Insert a new `pending` `upi_online` payment equal to `balance_paise` (`created_by = NULL`) and return `{ already_pending: false, amount_paise }`.

Never returns `payment_id`, `session_id`, `restaurant_id`, `table_id`, or `qr_token`.

### Error Codes (`POST /api/public/payments/upi-claim`)

| Error Code | HTTP | Meaning |
| --- | --- | --- |
| `INVALID_TABLE` | `404` | Restaurant or table QR token invalid/inactive |
| `NO_OPEN_SESSION` | `409` | Table has no open session right now |
| `ONLINE_PAYMENT_DISABLED` | `409` | Restaurant turned off UPI payments or has no UPI ID set |
| `NOTHING_DUE` | `409` | Current balance is `0` (already paid or no billable orders) |
| `TOO_MANY_CLAIMS` | `429` | 5+ rejected `upi_online` claims on this session |
| `INVALID_REQUEST` | `400` | Bad JSON, wrong content-type, or Zod validation failure |
| `PAYLOAD_TOO_LARGE` | `413` | Request body exceeds `2 KB` |
| `SERVER_ERROR` | `500` | Unexpected database/server error |

## 4. Customer Claim States (`payment_claim`)

Computed in `GET /api/public/session`:

- **`none`**: No pending `upi_online` payment, and either no rejected claim or the newest `upi_online` payment is not rejected (or balance is already `0`). Shows `Pay ₹X with UPI`, fallback UPI ID + Copy button, and `I have paid ₹X`.
- **`pending`**: At least one `pending` `upi_online` payment exists for the open session. Replaces pay/claim buttons with *"Payment sent for verification. The staff will confirm it shortly."*
- **`rejected`**: No pending claim, balance is still `> 0`, and the newest `upi_online` payment is `rejected`. Shows a gentle retry message (*"We could not verify your payment. Please try again or pay at the counter."*) and lets the customer try again (up to the 5-rejected limit).

## 5. Real-Phone Testing Checklist (Android & iPhone)

Because `upi://pay?...` deep-link handling varies across mobile operating systems, browsers, and UPI apps, test on real devices before launch:

- **Android (Chrome) + Google Pay / PhonePe / Paytm:**
  - Tap **Pay ₹X with UPI** — verify app chooser or default UPI app opens with payee name, exact amount, and note.
  - Note: Some UPI apps block or warn on `upi://pay` links when the recipient is a personal VPA rather than a merchant VPA, or when the link carries a pre-filled `am` parameter from an unverified source.
  - If the app rejects the intent, verify the fallback **UPI not opening? Pay to `<upi_id>`** + **Copy UPI ID** flow works smoothly in clipboard and shows the exact amount to enter manually.
- **iPhone (Safari):**
  - Tap **Pay ₹X with UPI** — iOS Safari may show a confirmation prompt (*"Open in ...?"*) or do nothing if no app registered the `upi://` scheme.
  - Verify the fallback **UPI ID + Copy UPI ID** box is clearly visible and easy to tap.
- **End-to-end claim & confirmation:**
  - Tap **I have paid ₹X** → confirm dialog → `Yes, I have paid`.
  - Confirm customer screen switches immediately to **Payment sent for verification**.
  - Confirm admin `/admin` card updates in realtime with the amber verification chip (**Confirm** / **Reject**).
  - Test **Reject** → customer screen shows the gentle retry message within ~5s.
  - Test **Confirm** → customer screen updates to **All paid. Thank you!** and hides pay buttons.
  - Test **Close Table** on admin → open customer tab switches to **Thank you! Your table has been closed.** and clears the local cart.
