# ScanDhaba — Restaurant Page Editor Notes (M12 / F2)

Reference for `supabase/migrations/010_restaurant_profile.sql`, `/admin/settings/restaurant-page`, and gallery management.

> **Note:** Module M11 (cache layer) was intentionally skipped by the owner. Actions call `revalidatePath()` directly (`/` , `/menu`, `/admin/settings`, `/admin/settings/restaurant-page`) inside safe `try/catch` blocks.

---

## 1. Single-Source Rule for Phone & Address

`phone` and `address` are **NOT** duplicated in `restaurant_profile`. Both `/admin/settings` and `/admin/settings/restaurant-page` edit `public.restaurants.phone` and `public.restaurants.address` using the exact same shared Zod schemas (`phoneSchema` and `addressSchema` exported from `src/lib/admin/validation.ts`).

- `name` and `logo_url` stay exclusively on `/admin/settings`.
- `slug` is read-only everywhere in the UI (see security finding on `restaurants` RLS `UPDATE` policy in the M12 report).

---

## 2. Field Limits & Validation Rules

All text fields are trimmed; empty strings are converted to `NULL` before saving.

| Group | Field | Column / Table | Limit & Validation |
| --- | --- | --- | --- |
| Basics | Tagline | `restaurant_profile.tagline` | Optional, max `120` chars |
| Basics | About | `restaurant_profile.about` | Optional, max `1500` chars, plain text with line breaks |
| Basics | Features | `restaurant_profile.features` | `text[]`, max `12` tags, each `1..30` chars, no case-insensitive duplicates |
| Contact | Phone | `restaurants.phone` | Optional, max `20` chars (shared `phoneSchema`) |
| Contact | Address | `restaurants.address` | Optional, max `200` chars (shared `addressSchema`) |
| Contact | WhatsApp | `restaurant_profile.whatsapp` | Optional; spaces/`+`/`-`/`()` stripped, stored digits only (`8..15` digits, e.g. `919876543210`) |
| Contact | Google Maps link | `restaurant_profile.map_url` | Optional, `https://` only (any host), max `500` chars |
| Contact | Instagram link | `restaurant_profile.instagram_url` | Optional, `https://`, host `instagram.com` or `www.instagram.com`, max `300` chars |
| Contact | Facebook link | `restaurant_profile.facebook_url` | Optional, `https://`, host `facebook.com`, `www.facebook.com`, `m.facebook.com`, or `fb.com`, max `300` chars |
| Timings | Opening Timings | `restaurant_profile.timings` | `jsonb` object (`{}` = not set); see §3 |
| Website | Landing page | `restaurant_profile.landing_enabled` | Boolean, default `true` |
| Website | Public menu | `restaurant_profile.public_menu_enabled` | Boolean, default `true` |
| Website | Show prices | `restaurant_profile.public_menu_show_prices` | Boolean, default `true` |
| Website | Hide out-of-stock | `restaurant_profile.public_menu_hide_unavailable` | Boolean, default `false` |
| Bill | Bill prefix | `restaurant_profile.bill_prefix` | Required, auto-uppercase `^[A-Z0-9]{1,6}$`, default `'SD'` |
| Bill | GSTIN | `restaurant_profile.gstin` | Optional, auto-uppercase, `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$` |
| Bill | FSSAI number | `restaurant_profile.fssai` | Optional, exactly `14` digits (`^[0-9]{14}$`) |
| Bill | Tax label | `restaurant_profile.tax_label` | `'Tax'` (default) or `'GST'` |
| Bill | Show CGST/SGST split | `restaurant_profile.show_gst_split` | Boolean, default `false` |
| Bill | Bill footer | `restaurant_profile.bill_footer` | Optional, max `120` chars |
| Business day | Start time | `restaurant_profile.business_day_start` | `time` (`HH:MM`, 24-hour IST), default `'00:00'` |

---

## 3. `timings` JSON Shape & Examples

Valid weekday keys: `mon`, `tue`, `wed`, `thu`, `fri`, `sat`, `sun`.

- Empty object `{}` means timings are not set yet.
- Each set day is either `{ "closed": true }` or `{ "open": "HH:MM", "close": "HH:MM" }` (24-hour IST).
- `open === close` is rejected.
- `close < open` is valid and means the restaurant **closes after midnight**.

Example (includes Monday closed and Friday/Saturday closing after midnight):
```json
{
  "mon": { "closed": true },
  "tue": { "open": "11:00", "close": "23:00" },
  "wed": { "open": "11:00", "close": "23:00" },
  "thu": { "open": "11:00", "close": "23:00" },
  "fri": { "open": "11:00", "close": "01:30" },
  "sat": { "open": "11:00", "close": "01:30" },
  "sun": { "open": "12:00", "close": "23:00" }
}
```

---

## 4. Gallery Rules & Storage Path

- Max **10 photos per restaurant**, enforced both in the UI and atomically by the `BEFORE INSERT` trigger `trg_restaurant_gallery_limit` (locks `restaurant_profile` row `FOR UPDATE`, raises `GALLERY_FULL`).
- Accepted formats: `PNG`, `JPEG`, `WebP`.
- Client compression (`compressMenuImageToWebp` with options): max `1200px` longest side, WebP, target `< 250 KB`, hard limit `1 MB`.
- Storage bucket & path: existing public bucket `menu-images` at `{restaurant_id}/gallery/{random-uuid}.webp` (allowed by `004_storage.sql` UUID first-folder policy).
- Server action `addGalleryImage()` verifies the submitted URL origin matches `NEXT_PUBLIC_SUPABASE_URL` and its path begins with `{restaurant_id}/gallery/`.
- Gallery actions (Add, Move up, Move down, Delete) save **immediately** (separate from the main **Save Changes** button). Delete removes the DB row first, then cleans up the storage object best-effort.

---

## 5. Important Behavioural Notes

- **Bill prefix:** Changing `bill_prefix` applies **only to new bills** created after the change (wired in M14). Existing bill numbers keep the prefix assigned when their session opened.
- **Business day start:** Bills belong to the IST business day in which their `table_sessions.opened_at` falls (used in M15 History and M16 CSV export). Changing `business_day_start` changes which day older bills are grouped under in reports (bills themselves are untouched).
- **Save atomicity:** `saveRestaurantPage()` updates `restaurants.{phone, address}` and `restaurant_profile` using the session-bound Supabase client; if the `restaurant_profile` update fails after `restaurants` succeeded, it performs a best-effort rollback of `phone` and `address`.

---

## 6. Which Later Modules Use Which Fields

| Later Module | Fields Used |
| --- | --- |
| **M13 Public Website (`/`, `/menu`)** | `PublicProfile` (`tagline`, `about`, `features`, `map_url`, `whatsapp`, `instagram_url`, `facebook_url`, `timings`, `fssai`, `public_menu_enabled`, `public_menu_show_prices`, `public_menu_hide_unavailable`, `landing_enabled`), `PublicGallery`, plus `restaurants.{name, logo_url, phone, address}`. **Never** exposes `gstin` or bill config. |
| **M14 Bills** | `bill_prefix`, `gstin`, `fssai`, `tax_label`, `show_gst_split`, `bill_footer` (plus `restaurants.{name, logo_url, phone, address}`). |
| **M15 History & M16 CSV Export** | `business_day_start` (Asia/Kolkata day boundaries). |
