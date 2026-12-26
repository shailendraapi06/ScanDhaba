# ScanDhaba — Version 2 Release Notes

Version 2 builds on the complete Version 1 baseline (M1–M10a) for a single-restaurant launch, keeping all V1 ordering, live admin, menu, QR, and payment workflows intact.

---

## What's New in V2

- **F2 — Restaurant Page Editor (`/admin/settings/restaurant-page`, M12):**
  Owners can edit tagline, about text, up to 12 feature tags, WhatsApp/Maps/Instagram/Facebook links, 7-day timings (including after-midnight closing), up to 10 gallery photos, public website switches, bill details (prefix, GSTIN, FSSAI, tax label, CGST/SGST split, footer), and business day start time (`Asia/Kolkata`). Phone and Address stay single-source with `/admin/settings`.
- **F3 — Public Landing Page (`/`, M13):**
  Mobile-first restaurant website with hero actions (View Menu, Call, WhatsApp, Directions), live IST Open now / Closed chip, about & feature tags, up to 8 popular dishes, gallery, location, timings, FSSAI footer, SEO metadata, Open Graph tags, `Restaurant` JSON-LD, `sitemap.xml`, and updated `robots.txt`.
- **F4 — Public Read-Only Menu (`/menu`, M13):**
  Fast read-only menu with search, sticky category chips, veg-only filter, and owner switches (menu on/off, hide prices on the server, hide out-of-stock items). Zero cart, token, or ordering controls.
- **F5 — Bills: Print, PDF & JPG (M14):**
  Sequential per-restaurant bill numbers (`SD-000001`, prefix snapshotted at session creation), shared receipt component (`80mm`, `58mm`, `A4`, remembered in `localStorage`), Print / PDF / JPG exports with `₹` and Hindi rendering, tax-added / tax-included / mixed / GST split display, `Provisional bill` watermark on open tables, Bill button on admin Orders and History, and customer `Download bill` once fully paid.
- **F6 — History (`/admin/history`, M15):**
  New top-level admin navigation item (5 items total: Orders, History, Menu, QR Codes, Settings). Includes **Bills** (default) and **Orders** tabs, IST business-day filtering, bookmarkable URL filters, sticky/card totals row covering all matching bills (`Cash + UPI = Paid`), 25-row pagination, and bill detail drawer with Print/PDF/JPG.
- **F7 — CSV Export (`/api/admin/export/bills`, `/api/admin/export/daily`, M16):**
  Authenticated, streaming CSV downloads (Bills CSV with active filters; Daily summary CSV with date range only), UTF-8 BOM + CRLF, spreadsheet formula-injection protection, exact `BigInt` paise-to-rupee formatting, max 366-day range, max 20,000 bills (`413`), zero customer PII, and no totals row.

---

## Intentionally Not Built in V2

- **Module M11 (custom cache wrapper / tagged loaders):** Skipped by owner decision. `/` and `/menu` use Next.js 16 built-in `"use cache"` (`cacheLife` 60s revalidate / 300s expire) + `revalidatePath()` on admin saves; customer ordering remains live from Postgres.
- **All PRD Section 2 "Not in V2" items:** Forgot password / custom email / daily email reports, payment gateway webhooks & auto-confirmation, staff roles, audit log, push notifications / PWA, kitchen screen, order editing by staff, staff-created orders, discounts, table transfer, item variants/add-ons, Hindi menu translation, takeaway, customer feedback, analytics dashboards, GST filing features, multi-restaurant switching, subscriptions, and platform admin panel.

---

## Migrations Added in V2

- **`010_restaurant_profile.sql`:** Adds `restaurant_profile` (1 row per restaurant, auto-created by trigger + backfilled) and `restaurant_gallery` (max 10 rows enforced by trigger), with strict RLS and member-only grants.
- **`011_bills.sql`:** Adds `bill_counters` (no client access), `table_sessions.bill_no` & `bill_prefix` (backfilled & unique per restaurant), trigger `assign_bill_no()`, `bill_label()`, and `admin_bill_detail()`.
- **`012_history.sql`:** Adds business-day window indexes on `table_sessions` and `orders`, internal helpers (`history_window`, `history_sessions`), and 5 authenticated RPCs (`admin_history_bills`, `admin_history_bills_totals`, `admin_history_orders`, `admin_history_orders_totals`, `admin_daily_summary`).

---

## Environment Variable Changes

- **Added (server-only):** `DEFAULT_RESTAURANT_SLUG` — slug of the single restaurant shown on `/` and `/menu` (required when `VERCEL_ENV === "production"`). Never use `demo-dhaba` in production.

## New Library Added

- `html-to-image` (`2.3.9`, pinned exact version) — used solely for receipt JPG/PDF rendering. No CSV, ZIP, date, or cache library was added.

---

## Known Limitations

- UPI claims remain manually verified by staff in their bank/UPI app.
- Read API rate limits are in-memory per serverless instance; `/` and `/menu` have no app-level rate limit (use Vercel Firewall rules).
- Bill PDFs are image-based (not text-selectable) to guarantee accurate `₹` and Hindi rendering.
- In GST split mode, the half percentage printed comes from the restaurant's current `tax_percent`. Confirm bill numbering series and GST wording with an accountant.
- No admin audit log yet; offset pagination is used on History.
- Changing `business_day_start` changes which day older bills group under in History and CSV exports.
- Lighthouse mobile scores are best-effort and must be recorded on the live production URL (`TO BE FILLED BY OWNER` in `docs/v2-release-checklist.md` and `docs/public-site-notes.md`).

---

## Short Upgrade Steps (Existing V1 Production)

1. Take a **manual Supabase backup**.
2. Run in SQL Editor in order: `010_restaurant_profile.sql` → *(optional `UPDATE restaurant_profile SET bill_prefix = ...`)* → `011_bills.sql` → `012_history.sql`.
3. Set `DEFAULT_RESTAURANT_SLUG` in Vercel Production (and confirm Preview deployments use dev Supabase keys).
4. Deploy V2 to Vercel.
5. Run `npm run smoke` against production and complete `docs/v2-release-checklist.md` Section D.
6. Replace the owner contact placeholder in `src/app/(public)/privacy/page.tsx`.
