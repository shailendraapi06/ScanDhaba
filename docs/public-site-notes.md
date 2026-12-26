# Public Website Notes (Module M13)

Module M13 implements the public restaurant website at `/` (landing page, Feature F3), `/menu` (read-only public menu, Feature F4), and the restyled `/privacy` page, matching the Stitch designs in `stitch_demo_dhaba_landing_page/`.

> **Owner decision:** Module M11 (cache wrapper, cache tags, `src/lib/cache`) is **intentionally skipped**. No `src/lib/cache` directory or tagged loader exists.

---

## 1. Data Helpers & Allow-Lists

All public database reads live in `src/lib/public/site.ts` (`"server-only"`), which is an allowed location for the service-role client per V2 TRD Section 0 rule 6 (verified by `scripts/check-secrets.mjs`).

- **Explicit column lists only** — never `select("*")`.
- **Never returned / never serialized:** `id`s (`restaurant_id`, `category_id`, item `id`), `qr_token`, `upi_id`, `gstin`, `bill_prefix`, `bill_footer`, `tax_label`, `show_gst_split`, `business_day_start`, or any customer/order/payment data.
- **Types (`src/types/site.ts`):**
  - `PublicRestaurantInfo`: `name`, `logo_url`, `phone`, `address`
  - `PublicProfile`: `tagline`, `about`, `features`, `map_url`, `whatsapp`, `instagram_url`, `facebook_url`, `timings`, `fssai`, `public_menu_enabled`, `public_menu_show_prices`, `public_menu_hide_unavailable`, `landing_enabled`
  - `PublicGallery`: `image_url`, `sort_order`
  - `PublicPopularItem`: `name`, `description`, `image_url`, `is_veg`, optional `price_paise`
  - `PublicSiteData`: `{ restaurant, profile, gallery, popularItems }`
  - `PublicMenuItem`: `name`, `description`, `image_url`, `is_veg`, `is_popular`, `is_available`, optional `price_paise`
  - `PublicMenuCategory`: `name`, `items`
  - `PublicMenuData`: `{ restaurant, profile, categories }`
- **Missing config / missing restaurant:** `getDefaultRestaurant()` reads server-only `DEFAULT_RESTAURANT_SLUG` (required when `VERCEL_ENV === "production"`). If missing in dev/preview or no active restaurant matches that slug, helpers log one short warning (no secrets) and return `null`, causing `/` and `/menu` to render `WebsiteNotSetUpView`.
- **Price hiding guarantee:** When `public_menu_show_prices` is `false`, `price_paise` is **omitted as a key** on the server — it is never shipped to the browser and never hidden merely with CSS.
- **Popular dishes cap & rule:** `popularItems` returns up to 8 items that are `is_popular = true`, `is_available = true`, and `is_archived = false`, ordered by category `sort_order` then item `sort_order`. When `public_menu_enabled` is `false`, `popularItems` is `[]`.
- **Empty categories dropped:** Categories with zero visible items (e.g. after filtering out unavailable items when `public_menu_hide_unavailable` is `true`) are omitted from `/menu`.

---

## 2. Rendering & Revalidation (Next.js 16)

Because `next.config.ts` enables `cacheComponents: true` (Next.js 16.5.3), `export const revalidate = 60` is unsupported. Instead:

- Public route loaders (`loadCachedSiteData()` in `src/app/(public)/page.tsx` and `loadCachedMenuData()` in `src/app/(public)/menu/page.tsx`) use `"use cache"` with `cacheLife({ revalidate: 60, stale: 60, expire: 300 })`.
- `src/lib/public/site.ts` itself remains a plain direct database reader (no custom cache wrapper or tags).
- `src/lib/public/revalidatePublicSite.ts` calls:
  - `revalidatePath("/")`
  - `revalidatePath("/menu")`
  - `revalidatePath("/sitemap.xml")`
  Each call is wrapped in `try/catch` so an admin save never fails if revalidation throws outside a request context.

> **Verification note:** Live database revalidation could not be exercised inside this workspace because Supabase credentials and `DEFAULT_RESTAURANT_SLUG` are not configured here. The owner should confirm on the live database that editing a price or profile updates `/` and `/menu` immediately after save (and within 60 seconds via time-based revalidation).

---

## 3. Behavior of the 4 Public Site Switches

| `landing_enabled` | `public_menu_enabled` | `/` behavior | `/menu` behavior | `sitemap.xml` |
| --- | --- | --- | --- | --- |
| `true` | `true` | Full landing page with Popular dishes & Menu links | Full read-only menu | `/` and `/menu` |
| `true` | `false` | Full landing page without Popular dishes or Menu links | `MenuUnavailableView` (`noindex`) | `/` only |
| `false` | `true` | Server redirect (`redirect("/menu")`) outside cache scope | Full read-only menu | `/menu` only |
| `false` | `false` | `ScanTableOnlyView` | `MenuUnavailableView` (`noindex`) | Empty |

- `public_menu_show_prices = false`: omits `price_paise` from server payloads for both Popular dishes (`/`) and `/menu`, and shows `"Ask staff for today's prices"` on `/menu`.
- `public_menu_hide_unavailable = true`: excludes unavailable items on `/menu` (and drops any category that becomes empty). When `false`, unavailable items render muted with an `Out of stock` badge and grayscale photo.

---

## 4. "Open now" IST Logic (`src/lib/timezone.ts`)

All open/closed calculations run in `Asia/Kolkata` (IST, UTC+05:30). Client components (`OpenNowChip` and `TimingsList`) compute "now" after hydration so cached HTML never freezes a stale day/status.

- **Normal hours** (`close > open`): open when `open <= currentMinutes < close`.
  - *Example:* Mon `11:00`–`23:00`. At Mon `18:30` -> **Open now · Closes 11:00 PM**. At Mon `23:00` -> **Closed**.
- **After-midnight / overnight hours** (`close < open`): a day's window runs from `open` until `24:00`, plus `00:00` until `close` on the **next** weekday.
  - *Example:* Fri `18:00`–`02:00`.
    - At Fri `22:15` -> **Open now · Closes 2:00 AM** (matches Friday's window).
    - At Sat `01:15` -> **Open now · Closes 2:00 AM** (checked against **previous day** Friday before checking Saturday).
    - At Sat `02:00` -> **Closed** (unless Saturday's own window is open).
- **24-hour / missing timings:** When a day has no valid open/close pair, it is treated as closed. When no day in the week has timings, `OpenNowChip` renders nothing and the timings section is omitted cleanly.

---

## 5. SEO & Indexing

- **`generateMetadata`** on `/` and `/menu`: dynamic title, description (`buildPublicDescription`), OpenGraph tags, Twitter summary card, canonical URL (when `NEXT_PUBLIC_APP_URL` is configured), and `robots: { index: false, follow: false }` when the site is not set up or `/menu` is disabled.
- **JSON-LD (`Restaurant`)** on `/`: generated by `buildRestaurantJsonLd()` with `name`, `description`, `image`, `telephone`, `address` (`PostalAddress`), `openingHoursSpecification`, and `hasMenu` (only when `public_menu_enabled` is `true`). Never includes `gstin`, IDs, or tokens. Serialized via `serializeJsonLd()` which escapes `<` as `\u003c`.
- **`src/app/sitemap.ts`**: emits absolute URLs for `/` (when `landing_enabled`) and `/menu` (when `public_menu_enabled`) using `NEXT_PUBLIC_APP_URL`. Returns `[]` if origin or restaurant is unavailable.
- **`src/app/robots.ts`**: allows `["/", "/menu", "/privacy"]`, disallows `["/admin", "/api", "/r"]`, and includes the `sitemap` URL when `NEXT_PUBLIC_APP_URL` is configured.

---

## 6. Exhaustive Revalidation Audit

Scope searched: `src/app/admin`, `src/app/api/admin`, and `src/lib/admin` for `\.(insert|update|upsert|delete|rpc)\(`.

| File | Action | Tables / RPCs written | Revalidates public site? |
| --- | --- | --- | --- |
| `src/app/admin/(panel)/menu/actions.ts` | `saveMenuItemAction` (update) | `menu_items` | Yes (`revalidatePublicSite()`) |
| `src/app/admin/(panel)/menu/actions.ts` | `saveMenuItemAction` (create) | `menu_items` | Yes (`revalidatePublicSite()`) |
| `src/app/admin/(panel)/menu/actions.ts` | `updateItemStockAction` | `menu_items` | Yes (`revalidatePublicSite()`) |
| `src/app/admin/(panel)/menu/actions.ts` | `updateItemPriceAction` | `menu_items` | Yes (`revalidatePublicSite()`) |
| `src/app/admin/(panel)/menu/actions.ts` | `deleteMenuItemAction` (archive) | `menu_items` | Yes (`revalidatePublicSite()`) |
| `src/app/admin/(panel)/menu/actions.ts` | `deleteMenuItemAction` (delete) | `menu_items` | Yes (`revalidatePublicSite()`) |
| `src/app/admin/(panel)/menu/actions.ts` | `createCategoryAction` | `menu_categories` | Yes (`revalidatePublicSite()`) |
| `src/app/admin/(panel)/menu/actions.ts` | `renameCategoryAction` | `menu_categories` | Yes (`revalidatePublicSite()`) |
| `src/app/admin/(panel)/menu/actions.ts` | `reorderCategoriesAction` | `menu_categories` | Yes (`revalidatePublicSite()`) |
| `src/app/admin/(panel)/menu/actions.ts` | `deleteCategoryAction` | `menu_categories` | Yes (`revalidatePublicSite()`) |
| `src/lib/admin/actions.ts` | `updateSettingsAction` | `restaurants`, `restaurant_settings` | Yes (`revalidatePublicSite()`) |
| `src/app/admin/(panel)/settings/restaurant-page/actions.ts` | `saveRestaurantPage` | `restaurants`, `restaurant_profile` | Yes (`safeRevalidatePaths()` -> `revalidatePublicSite()`) |
| `src/app/admin/(panel)/settings/restaurant-page/actions.ts` | `addGalleryImage` | `restaurant_gallery` | Yes (`safeRevalidatePaths()` -> `revalidatePublicSite()`) |
| `src/app/admin/(panel)/settings/restaurant-page/actions.ts` | `moveGalleryImageUp` / `moveGalleryImageDown` | `restaurant_gallery` | Yes (`safeRevalidatePaths()` -> `revalidatePublicSite()`) |
| `src/app/admin/(panel)/settings/restaurant-page/actions.ts` | `deleteGalleryImage` | `restaurant_gallery` | Yes (`safeRevalidatePaths()` -> `revalidatePublicSite()`) |
| `src/app/admin/(panel)/qr/actions.ts` | Table QR actions | `restaurant_tables` | No (does not affect public site) |
| `src/app/admin/(panel)/actions.ts` | Order & payment actions | `admin_*` RPCs | No (does not affect public site) |

---

## 7. Lighthouse Scores (Owner Measurement)

Targets: Mobile Performance >= 90 (best effort). Do not fill with synthetic estimates.

| Route | Device | Performance | Accessibility | Best Practices | SEO | Measured by / Date |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | Mobile | TO BE FILLED BY OWNER | TO BE FILLED BY OWNER | TO BE FILLED BY OWNER | TO BE FILLED BY OWNER | TO BE FILLED BY OWNER |
| `/menu` | Mobile | TO BE FILLED BY OWNER | TO BE FILLED BY OWNER | TO BE FILLED BY OWNER | TO BE FILLED BY OWNER | TO BE FILLED BY OWNER |
