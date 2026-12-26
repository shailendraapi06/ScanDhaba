# CSV Export Notes (Module M16)

Reference for ScanDhaba V2 feature **F7 (CSV Export)**. No database migration and no new libraries are used; exports read directly from the existing Migration 012 RPCs via the logged-in admin's session-bound Supabase client.

---

## 1. Routes & Parameters

Both routes run on the default Node.js runtime (dynamic per request via `cookies()` and `request.nextUrl.searchParams`, with no `dynamic`/`runtime` route exports since `cacheComponents` is enabled), send `Cache-Control: no-store`, accept `GET` only, derive `restaurant_id` exclusively from `restaurant_members` for the authenticated user, and never use the service-role client.

### Bills CSV
- **Endpoint:** `GET /api/admin/export/bills`
- **Filename:** `scandhaba-bills_{from}_to_{to}.csv`
- **Query parameters:**
  - `from` (required): `YYYY-MM-DD` calendar date
  - `to` (required): `YYYY-MM-DD` calendar date
  - `status` (optional): `all` | `open` | `closed` (unknown/missing defaults to `all`)
  - `payment` (optional): `all` | `paid` | `unpaid` (unknown/missing defaults to `all`)
  - `method` (optional): `all` | `cash` | `upi` (unknown/missing defaults to `all`)
  - `table` (optional): table UUID (non-empty invalid UUID returns `400 INVALID_FILTER`)
- **RPCs used:**
  1. `admin_history_bills_totals` (preflight count check against `EXPORT_MAX_BILLS`)
  2. `admin_history_bills` (paged at `p_limit: 100`, `p_sort: "asc"`, `p_include_items: true`, safety cap `210` pages)
- **Streaming:** Fetches page 1 before opening the `ReadableStream` so database errors return proper JSON HTTP errors (`400`/`403`/`500`) instead of a partial CSV. Stops cleanly on client disconnect (`request.signal` / stream `cancel()`).

### Daily summary CSV
- **Endpoint:** `GET /api/admin/export/daily`
- **Filename:** `scandhaba-daily_{from}_to_{to}.csv`
- **Query parameters:**
  - `from` (required): `YYYY-MM-DD` calendar date
  - `to` (required): `YYYY-MM-DD` calendar date
  - Any other query parameters (`status`, `payment`, `method`, `table`, etc.) are ignored.
- **RPC used:** `admin_daily_summary`

### Precheck Server Action
- **File:** `src/app/admin/(panel)/history/actions.ts` (`precheckExport`)
- Uses only the session-bound server client to call `admin_history_bills_totals` before triggering a Bills CSV download from the UI.
- Returns `{ ok: false, status: 401 }` if unauthenticated (client redirects to `/admin/login`), `{ ok: false, status: 413 }` if over `EXPORT_MAX_BILLS`, or `{ ok: true, billsCount, maxBills }`.

---

## 2. Exact Column Lists

### Bills CSV (17 columns)
```
Bill No,Business Date,Opened At,Closed At,Table,Status,Orders,Order Numbers,Items,Subtotal,Service Charge,Tax,Bill Total,Cash Paid,UPI Paid,Balance,Payment Status
```

- `Status` labels: `Open`, `Closed`
- `Payment Status` labels: `Paid`, `Part paid`, `Unpaid`, `No charge`
- `Opened At` / `Closed At`: formatted in IST (`Asia/Kolkata`) as `YYYY-MM-DD HH:mm` (empty when `closed_at` is null)
- `Order Numbers`: comma-separated integer list (e.g. `"1, 2"`)
- `Items`: aggregated `items_summary` from `admin_history_bills` (capped at 500 chars by SQL)

### Daily summary CSV (9 columns)
```
Business Date,Bills,Orders,Bills Total,Service Charge,Tax,Cash,UPI,Unpaid
```

---

## 3. CSV Format Rules (`src/lib/csv.ts`)

- **Encoding:** UTF-8 with leading BOM (`\uFEFF`) so Hindi / Devanagari text opens cleanly in Microsoft Excel and Google Sheets.
- **Line endings:** CRLF (`\r\n`) on every row including the header.
- **Quoting (RFC 4180):** Any text cell containing `,`, `"`, `\r`, or `\n` is wrapped in double quotes with internal quotes doubled (`""`).
- **Formula injection protection:** Any text cell starting with `=`, `+`, `-`, `@`, `\t`, or `\r` is prefixed with a single apostrophe (`'`) before quoting.
- **Money formatting (`csvMoney`):** Uses `BigInt` integer arithmetic only (no floats), outputs exact 2 decimal places with `.` separator, no currency symbol, no thousands separator, and is **never** passed through the formula guard.
- **Integer formatting (`csvInt`):** Plain base-10 integer string with no thousands separator.
- **HTTP headers:**
  - `Content-Type: text/csv; charset=utf-8`
  - `Content-Disposition: attachment; filename="..."`
  - `Cache-Control: no-store`
  - `X-Content-Type-Options: nosniff`

---

## 4. Worked Examples

Verified with the helper functions in `src/lib/csv.ts` and `src/lib/timezone.ts`:

| Helper & Input | Output | Notes |
| --- | --- | --- |
| `csvText("A, B")` | `"A, B"` | Contains comma, RFC 4180 quoted |
| `csvText('He said "hi"')` | `"He said ""hi"""` | Inner double quotes doubled |
| `csvText("=1+1")` | `'=1+1` | Formula prefix neutralized with `'` |
| `csvText("-5")` | `'-5` | Leading `-` neutralized with `'` |
| `csvText("पनीर टिक्का")` | `पनीर टिक्का` | Plain UTF-8 Hindi text (BOM enables Excel display) |
| `csvText(null)` | `""` | Empty cell |
| `csvMoney(0)` | `0.00` | Zero paise |
| `csvMoney(5)` | `0.05` | Single-digit paise zero-padded |
| `csvMoney(100)` | `1.00` | Exact whole rupee |
| `csvMoney(36750)` | `367.50` | Integer paise to 2-decimal rupee string |
| `csvMoney(null)` | `0.00` | Null/undefined fallback |
| `csvInt(12)` | `12` | Plain integer count |
| `formatIstDate("2026-10-01T18:35:00Z")` | `2026-10-02` | UTC evening rolled to next IST day |
| `formatIstDateTime("2026-10-01T18:35:00Z")` | `2026-10-02 00:05` | Midnight handled as `00:05` (never `24:05`) |

---

## 5. Limits, Inclusions & Exclusions

- **Date range limit:** Maximum **366 inclusive calendar days** (`to - from < 366`). Larger ranges return `400 RANGE_TOO_LARGE`; invalid dates or `from > to` return `400 INVALID_RANGE`.
- **Bill count limit:** `EXPORT_MAX_BILLS = 20000` (defined in `src/lib/export/exportParams.ts`). Exceeding this returns `413 TOO_MANY_BILLS` (`"Too many bills. Please choose a shorter date range."`).
- **Page safety cap:** `EXPORT_MAX_PAGES = 210` pages (`100` rows per page).
- **No customer PII:** Neither route ever selects or exports customer names or phone numbers.
- **No totals row:** Neither CSV includes a footer/totals row so spreadsheet `SUM()` and pivot tables stay clean.
- **Daily summary scope:** Always includes all bills in `[from, to]`; status, payment, method, and table filters are intentionally ignored.
- **Orders tab behavior:** The Export button stays available on the Orders tab and always exports bills. Session-specific filters (`status`, `payment`, `method`) reset to `all` when triggered from the Orders tab while the shared `table` filter is preserved.

---

## 6. Reconciling with the History Totals Row

For the exact same `from`, `to`, and filters on the **Bills** tab:
- `SUM(Bill Total)` in Bills CSV = **Bills total** in History Totals row
- `SUM(Cash Paid)` in Bills CSV = **Cash** in History Totals row
- `SUM(UPI Paid)` in Bills CSV = **UPI** in History Totals row
- `SUM(Balance)` in Bills CSV = **Unpaid** in History Totals row
- `Row count (excluding header)` = **Bills count** in History Totals row

For **Daily summary CSV** over `[from, to]` (with no extra filters on History):
- `SUM(Bills Total)` across all days = History **Bills total** for `[from, to]`
- `SUM(Cash)` + `SUM(UPI)` = History **Paid total** for `[from, to]`
- `SUM(Unpaid)` = History **Unpaid** for `[from, to]`

---

## 7. Testing the 20,000-Bill Limit

To test the `413 TOO_MANY_BILLS` path without seeding 20,001 rows:
1. Temporarily set `EXPORT_MAX_BILLS = 5` in `src/lib/export/exportParams.ts`.
2. Open `/admin/history` on a range containing more than 5 bills and click **Export → Download Bills CSV** (expects inline/toast error `"Too many bills. Please choose a shorter date range."`).
3. Hit `/api/admin/export/bills?from=...&to=...` directly in the browser while logged in (expects HTTP `413` JSON with `TOO_MANY_BILLS`).
4. Restore `EXPORT_MAX_BILLS = 20000` immediately after testing.
