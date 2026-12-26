# ScanDhaba Version 2 — Release Verification Checklist (M17a)

Complete every row before declaring V2 live in production. Leave **Pass / Fail** empty until tested on the actual target environment.

> **Note:** Module M11 (custom cache wrapper & tags) was intentionally skipped. F1 Lighthouse targets are tracked as best effort under section D (`TO BE FILLED BY OWNER`).

---

## A. Version 1 Regression (End-to-End)

| Id | Area | Test (Exact Steps) | Expected Result | Pass / Fail |
| --- | --- | --- | --- | --- |
| A1 | QR Scan | Scan a printed table QR code on a phone camera. | Opens `/r/{slug}?t={token}` with the right restaurant name and exact table label. | |
| A2 | Menu & Cart | Search, filter veg/categories, open item sheet, add 2 items, adjust quantity, reload page. | Cart items and quantities persist from `localStorage`. | |
| A3 | Place Order | Tap Review → add cooking note + optional name/phone → Place Order. | Redirects to Status screen with order number and `Unpaid` bill summary. | |
| A4 | Live Admin Card | Watch `/admin` on another device as the order is placed. | Table card appears live (< 2s) with items, notes, total, and `Unpaid` badge. | |
| A5 | Status Changes | Move order `New` → `Preparing` → `Served` in `/admin`. | Customer Status screen updates within ~5s without manual refresh. | |
| A6 | Second Order | From the same table, tap Add more items and place another order. | Joins the same admin table card and increases the running bill total. | |
| A7 | UPI Claim & Confirm | Customer taps Pay with UPI → I have paid. Admin checks bank app → taps Confirm. | Amber verify chip appears on admin card; after Confirm, both screens show `Paid`. | |
| A8 | UPI Claim Reject | Place another order (becomes `Part paid`). Customer taps I have paid. Admin taps Reject. | Customer sees a gentle retry message within ~5s and can retry or pay at counter. | |
| A9 | Mark as Paid (Cash) | Tap Mark as Paid → choose Cash → confirm remaining balance. | Bill becomes `Paid` and balance drops to `₹0`. | |
| A10 | Close Table | Try Close Table with an unserved/unpaid order; then serve + pay and close cleanly. | Blocked while unserved/unpaid; closes cleanly when settled; customer sees Thank you & cart clears. | |
| A11 | New Session | Scan the same table QR again after Close Table and place an order. | Starts a brand-new session with a new sequential bill number. | |
| A12 | QR Regenerate | In `/admin/qr`, regenerate Table 1's QR and open the old URL. | Old link immediately returns invalid-table state; new link works. | |
| A13 | Ordering Paused | Toggle **Accept orders** OFF in `/admin/settings` and open the customer menu. | Menu remains visible with paused banner; ordering buttons disabled; POST returns `409`. | |
| A14 | Out of Stock | Mark a dish Out of stock in `/admin/menu` and try ordering it from a stale cart. | Server refuses with `ITEM_UNAVAILABLE`; cart refreshes cleanly. | |
| A15 | Invalid / Missing Token | Open `/r/{slug}` (no token) and `/r/{slug}?t=invalid`. | Friendly invalid/missing QR state; no internal IDs or errors leaked. | |

---

## B. Version 2 Features (PRD F2–F7)

| Id | Area | Test (Exact Steps) | Expected Result | Pass / Fail |
| --- | --- | --- | --- | --- |
| B1 | F2 Save & Refresh | In `/admin/settings/restaurant-page`, edit tagline, about, features, WhatsApp, map link, socials, timings, FSSAI, GSTIN, bill prefix, footer, tax label, GST split, business day start → Save → refresh. | Every field persists after refresh and reflects on `/` and `/menu` within ~60s (immediately after revalidation). | |
| B2 | F2 Validation | Try saving `http://` map link, bad GSTIN, 13-digit FSSAI, 13th feature tag, or uploading an 11th gallery photo. | Refused with clear plain-language validation message; bad data not saved. | |
| B3 | F2 Shared Phone/Address | Edit Phone and Address in Restaurant Page, save, open `/admin/settings`. Reverse the test. | Both screens stay in sync (single source of truth on `restaurants`). | |
| B4 | F2 Slug Read-Only | Check `/admin/settings/restaurant-page` and `/admin/settings`. | Restaurant `slug` cannot be edited from the UI. | |
| B5 | F2 Gallery | Upload photo, reorder with Up/Down, delete photo. | Compressed WebP uploaded under `{restaurant_id}/gallery/`; order updates and delete removes row cleanly. | |
| B6 | F3 Landing Page | Open `/` logged out in an incognito window. | Loads with zero login/QR, no cart/order controls, empty sections hidden, View Menu/Call/WhatsApp/Directions work. | |
| B7 | F3 Switches Off | Turn `landing_enabled` OFF (with menu ON), then turn both OFF. | `/` redirects to `/menu`; with both OFF, `/` shows minimal Scan-the-QR page. | |
| B8 | F3 Open Now Midnight | Set Friday timings `18:00`–`02:00`, check chip on Saturday `01:15 IST` (or verify `getOpenNowStatus`). | Shows `Open now · closes 2:00 AM`; after `02:00 AM` shows Closed with next opening time. | |
| B9 | F4 Public Menu | Open `/menu` logged out. Test search, category scroll chips, and veg-only filter. | Matches admin menu; archived items & empty categories omitted; no ADD/cart buttons. | |
| B10 | F4 Menu Switches | Toggle `public_menu_show_prices` OFF, `public_menu_hide_unavailable` ON, then `public_menu_enabled` OFF. | Prices omitted from HTML/payload (not just hidden in CSS); out-of-stock removed; menu-off shows friendly unavailable page. | |
| B11 | F3/F4 Leak Check | Inspect page source of `/` and `/menu` and run `npm run smoke` with `SMOKE_GSTIN`. | Zero occurrences of `qr_token`, `restaurant_id`, `table_id`, `upi_id`, `session_id`, `gstin`, or real GSTIN value. | |
| B12 | F5 Bill Numbers | Create 2 new sessions back to back, then change `bill_prefix` and create a 3rd. | First two stay sequential with old prefix (e.g. `SD-000001`, `SD-000002`); 3rd uses new prefix; no duplicates. | |
| B13 | F5 Provisional & Content | Open Bill dialog on an open table card, then close the table and reopen from History. | Open shows `Provisional bill`; closed is final. Cancelled/pending orders excluded. Identical items at same price merge. | |
| B14 | F5 Tax & GST Split | Check a bill with tax added, tax included, mixed, and `show_gst_split = true` (odd paise). | Matches worked examples in `docs/bill-notes.md` (CGST = `floor(tax/2)`, SGST = remainder). Never says `"Tax Invoice"`. | |
| B15 | F5 Totals Agreement | Compare a bill's subtotal, service, tax, total, paid, balance across Bill dialog, Admin card, and History row. | All three match to the exact paisa. | |
| B16 | F5 Customer Download | On `/r/{slug}/status`, check Download bill before and after `paid`; close table and check Thank you screen. | Hidden while unpaid/part-paid; visible once paid and stays downloadable on Thank you screen of that visit. | |
| B17 | F5 Sizes & Filenames | Switch between 80mm, 58mm, A4, reload page, download PDF and JPG. | Size remembered in `localStorage`; filenames match `{label}.pdf` / `{label}.jpg`. | |
| B18 | F6 Acceptance Day | *(Dev/staging only with `supabase/dev/seed_history_demo.sql`)* Open `/admin/history` for the Acceptance Day (`today - 2d`, see `docs/history-notes.md`). | Shows **3 bills · Bills total ₹1,000 · Paid ₹800 · Cash ₹500 · UPI ₹300 · Unpaid ₹200**. | |
| B19 | F6 Filters & Invariant | Filter Acceptance Day by `Unpaid`, then `Cash`, then test a multi-day range across pages. | `Unpaid` shows only Bill C (`₹200` / Unpaid `₹200`). `Cash` shows only Bill A. `Cash + UPI = Paid` always holds; `No charge` adds ₹0 to Unpaid. | |
| B20 | F6 Orders Tab & Privacy | Open Orders tab, filter status/table, inspect Bills drawer and API payloads. | Order rows link to bill drawer; zero customer phone numbers shown anywhere in History or bill drawer. | |
| B21 | F6 Speed *(Dev/staging)* | Run `supabase/dev/seed_history_perf.sql` (5,000 bills) and open `/admin/history` across 120 days; clean up afterwards. | Loads and switches filters in under 2 seconds. | |
| B22 | F7 Bills & Daily CSV | Export Bills CSV and Daily summary CSV for Acceptance Day and the 10-day demo range. | Filenames include dates; no totals row; no customer phone/name; sums equal History Totals row for identical filters. | |
| B23 | F7 Daily Ignores Filters | Apply `Paid` + `UPI` filter on Bills tab and download Daily summary CSV. | Daily summary still includes ALL bills in `[from, to]`, ignoring extra filters. | |
| B24 | F7 Formula Guard & Limits | Check a cell starting with `=1+1` (or `+`, `-`, `@`); test range >366 days; test unauthenticated GET to `/api/admin/export/bills` and `/daily`. | Formula prefix neutralized with `'`; >366 days refused (`400`); logged-out returns `401` JSON with no CSV. | |
| B25 | F7 Max Bills Limit | Temporarily set `EXPORT_MAX_BILLS = 5` in `src/lib/export/exportParams.ts`, export >5 bills, then restore `20000`. | UI shows clear error and route returns HTTP `413 TOO_MANY_BILLS`. | |

---

## C. Real Devices & Third-Party Tools

| Id | Area | Test (Exact Steps) | Expected Result | Pass / Fail |
| --- | --- | --- | --- | --- |
| C1 | Low-End Android Chrome | Open `/`, `/menu`, `/r/{slug}?t=...`, place order, download Bill PDF and JPG with `₹` and a Hindi dish name. | Layouts fit `360px` width cleanly; `₹` and Hindi render correctly in both PDF and JPG. | |
| C2 | iPhone Safari | Open `/`, `/menu`, `/r/{slug}?t=...`, place order, test Bill PDF and JPG download (including retry if blank). | Safe-area insets respected; `₹` and Hindi render correctly in PDF and JPG. | |
| C3 | Thermal Printer / Print | Print an 80mm (and 58mm if available) bill from BillDialog. | Prints only the receipt cleanly without header/nav/dialog chrome. | |
| C4 | Excel & Google Sheets | Open both Bills CSV and Daily summary CSV in Microsoft Excel and Google Sheets. | Hindi text readable (UTF-8 BOM), rupee columns recognized as numbers (no `₹` or comma separators), `=1+1` does not execute. | |

---

## D. Production Verification

| Id | Area | Test (Exact Steps) | Expected Result | Pass / Fail |
| --- | --- | --- | --- | --- |
| D1 | Smoke Script | Run `SMOKE_BASE_URL=... SMOKE_SLUG=... SMOKE_TOKEN=... SMOKE_GSTIN=... npm run smoke` against production. | All checks print `PASS` (`0 FAILED`). | |
| D2 | Lighthouse `/` (Mobile) | Run Lighthouse mobile (slow 4G throttling) on production `/`. Record score & LCP. | `TO BE FILLED BY OWNER` (target ≥ 90, best effort). | |
| D3 | Lighthouse `/menu` (Mobile) | Run Lighthouse mobile on production `/menu`. Record score & LCP. | `TO BE FILLED BY OWNER` (target ≥ 90, best effort). | |
| D4 | Lighthouse `/r/{slug}?t=...` | Run Lighthouse mobile on customer menu (~100 items if available). Record score & LCP. | `TO BE FILLED BY OWNER` (target ≥ 85, LCP ≤ 2.5s, best effort). | |
| D5 | Real Restaurant Content | Verify `/`, `/menu`, `/privacy`, timings, gallery, and FSSAI show real restaurant data (no `demo-dhaba` or placeholder contact text). | Real restaurant live; `src/app/(public)/privacy/page.tsx` owner contact filled in. | |
| D6 | Env Var Verification | Confirm `DEFAULT_RESTAURANT_SLUG` in Vercel Production equals the real restaurant's slug and `NEXT_PUBLIC_APP_URL` is exact HTTPS origin. | Both verified; preview deployments use dev Supabase keys (not production). | |
| D7 | Live Bill & CSV | Print/download one real bill PDF/JPG and export one real Bills CSV + Daily summary CSV from production `/admin/history`. | Totals match admin card, bill, History totals, and CSV sums cleanly. | |
| D8 | SQL Checks *(Dev/Staging)* | Confirm `m12_checks.sql`, `m14_checks.sql`, `m15_checks.sql` (and V1 checks) report `0 FAILED`. | All checks pass with zero failures. | |
