# ScanDhaba Version 2: Technical Requirements Document (TRD)

Version 2.0 | Single-restaurant edition | Source of truth for HOW Version 2 is built. Companion to the ScanDhaba V2 PRD (WHAT). These two documents fully replace the Version 1 PRD and TRD.

## 0. Rules for developers and AI coding tools

1. Before any module, read this TRD, the V2 PRD, CLAUDE.md and the migrations supabase/migrations/001 to 009. Section 1 describes the Version 1 baseline. If the repository differs from it, STOP and report each difference before changing anything. For Version 1 objects the repository migrations are authoritative; for Version 2 objects this TRD is authoritative.
2. Do not invent tables, columns, functions, routes, environment variables or libraries. Everything V2 adds is listed in this TRD. If you think something is missing, stop and ask.
3. Never edit a migration that was already applied. Add a new numbered file. V2 uses migrations 010, 011 and 012 only.
4. Work on one module at a time. Respect its Do-not list. Do not start the next module.
5. The server and the database calculate money, bill numbers, totals and statuses. The browser is never trusted.
6. The service-role Supabase client is allowed only in: src/lib/supabase/service.ts, src/app/api/public/**, src/app/api/webhooks/**, src/lib/rateLimit\*.ts, and the new public-site data helpers under src/lib/public/\*\*. Admin code uses only session-bound clients.
7. Never print or log secrets, QR tokens, UPI ids, customer phone numbers or full request bodies.
8. Every module ends with: lint, typecheck, check:secrets, build, SQL check file results, and exact manual test steps. Leave changes uncommitted until the owner confirms.
9. Do not fabricate measurements. Performance numbers must come from a real run; if a tool cannot be run, give the owner the steps to measure.
10. When this document says ask, ask. Do not choose silently.

## 1. Version 1 baseline (as built, modules M1 to M10a)

### 1.1 Stack

Next.js (App Router, TypeScript, src directory), Tailwind CSS with shadcn/ui, Supabase (PostgreSQL, Auth, Realtime, Storage), zod, jspdf, qrcode, lucide-react. Hosting: Vercel (app) and Supabase (data). Currency INR, money stored as integer paise, time zone Asia/Kolkata.

### 1.2 Routes that exist

| Area | Routes |
| --- | --- |
| Customer (token in URL) | /r/\[slug\], /r/\[slug\]/review, /r/\[slug\]/status |
| Admin | /admin/login, /admin (Orders), /admin/menu, /admin/qr, /admin/settings |
| Public API | GET /api/public/menu, GET /api/public/session, POST /api/public/orders, POST /api/public/payments/upi-claim |
| Other | /api/health, /health, /privacy, robots |

### 1.3 Database objects that exist (migrations 001 to 009)

| Kind | Names |
| --- | --- |
| Tables | restaurants, restaurant\_members, restaurant\_settings, restaurant\_tables, menu\_categories, menu\_items, table\_sessions, orders, order\_items, payments, rate\_limits |
| View | session\_summary (session\_id, restaurant\_id, table\_id, status, bill\_paise, paid\_paise, balance\_paise, payment\_status, has\_pending\_payment) |
| Functions | is\_member, place\_order, admin\_set\_order\_status, admin\_record\_payment, admin\_resolve\_payment, admin\_close\_session, claim\_upi\_payment, check\_rate\_limit, set\_updated\_at |
| Storage | public bucket menu-images, path rule {restaurant\_id}/...; members write only inside their own restaurant folder |
| Realtime | orders, payments, table\_sessions |

Key columns used by V2: restaurants(id, name, slug, logo\_url, phone, address, is\_active); restaurant\_settings(restaurant\_id, upi\_id, online\_payment\_enabled, counter\_payment\_enabled, tax\_enabled, tax\_percent, prices\_include\_tax, service\_charge\_percent, accept\_orders, require\_approval, sound\_alerts); restaurant\_tables(id, restaurant\_id, label, qr\_token, sort\_order, is\_active); menu\_categories(id, restaurant\_id, name, sort\_order); menu\_items(id, restaurant\_id, category\_id, name, description, price\_paise, image\_url, is\_veg, is\_popular, is\_available, is\_archived, sort\_order); table\_sessions(id, restaurant\_id, table\_id, status, opened\_at, closed\_at, closed\_reason, customer\_name, customer\_phone); orders(id, restaurant\_id, session\_id, order\_no, status, note, subtotal\_paise, tax\_paise, service\_paise, total\_paise, created\_at, updated\_at); order\_items(id, order\_id, menu\_item\_id, name\_snapshot, unit\_price\_paise, quantity, note); payments(id, restaurant\_id, session\_id, amount\_paise, method, status, gateway\_ref, created\_by, confirmed\_at, created\_at).

### 1.4 Environment variables that exist

NEXT\_PUBLIC\_SUPABASE\_URL, NEXT\_PUBLIC\_SUPABASE\_ANON\_KEY, SUPABASE\_SERVICE\_ROLE\_KEY, NEXT\_PUBLIC\_APP\_URL, RATE\_LIMIT\_SALT. V2 adds exactly one: DEFAULT\_RESTAURANT\_SLUG (server only).

### 1.5 Existing helpers to reuse (do not duplicate)

src/lib/money.ts (formatPaise, rupeesToPaise), src/lib/status.ts (enums), src/lib/supabase/{browser,server,service}.ts, getAdminContext, resolveTable, rateLimit helpers, upiLink, customer token and links helpers, the image compression helper, the shared zod schemas, the toast and dialog components, src/types/database.ts and src/types/public.ts, the check:secrets script, the smoke script.

## 2. Conventions for all V2 work

- **Money:** integer paise in the database and in code. Convert to rupees only for display (formatPaise) and for CSV (plain number with 2 decimals, dot separator).
- **Time:** store timestamptz. Display and day boundaries use Asia/Kolkata. Create ONE helper src/lib/timezone.ts for IST formatting and business-day calculations; no other file computes day boundaries.
- **Library rule:** the only new library allowed in V2 is html-to-image (module M14). Dates use Intl and small helpers (no date library). CSV is written by hand (no CSV library).
- **Errors:** database functions raise exceptions whose message is exactly a code word (for example FORBIDDEN). Server code maps codes to HTTP statuses and plain messages. Never leak SQL text.
- **Validation:** every server action and route validates input with zod, trims text, and enforces the limits in this TRD.
- **Plain text only:** all owner-entered text (tagline, about, features, notes, names) is rendered as text. Never use dangerouslySetInnerHTML for it.
- **Docs:** each module adds or updates a notes file in docs/ and the Progress log in CLAUDE.md.
- **Admin navigation (V2):** five items in this order: Orders (/admin), History (/admin/history), Menu (/admin/menu), QR Codes (/admin/qr), Settings (/admin/settings). The Restaurant page lives at /admin/settings/restaurant-page and is opened from a card in Settings.

## 3. Security model (V2 additions)

- Public site pages and the public menu read data on the server with the service-role client through allow-listed helpers (explicit column lists and explicit public types). They never use select star and never return ids of tables, sessions, orders or payments, qr\_token, upi\_id, gstin, customer data.
- New tables restaurant\_profile, restaurant\_gallery and bill\_counters have row level security ON. Anonymous role has no access. Members of the restaurant can read and update their own profile and gallery; bill\_counters has no policy for any client role.
- New database functions are SECURITY DEFINER with search\_path = public, pg\_temp, check is\_member(restaurant\_id) first, REVOKE EXECUTE from public and anon, GRANT EXECUTE to authenticated.
- CSV export routes need a valid admin session and derive the restaurant from the logged-in user, never from a query parameter.
- JSON-LD and any script content is generated with JSON.stringify and the character < replaced by \\u003c.
- Robots: allow /, /menu and /privacy; disallow /admin, /api and /r. Pages under /r and /admin keep noindex.
- Security headers from V1 stay on all routes.

## 4. V2 change overview

| Module | Migration | New or changed routes | New library | New env |
| --- | --- | --- | --- | --- |
| M11 Fast menu foundation | none | /r/\[slug\] gets server-rendered initial data; /api/public/menu keeps its response shape | none | none |
| M12 Restaurant profile and editor | 010 | /admin/settings/restaurant-page | none | none |
| M13 Public website | none | /, /menu, /sitemap.xml, updated robots | none | DEFAULT\_RESTAURANT\_SLUG |
| M14 Bills | 011 | Bill dialog in admin Orders, History and the customer Status screen; /api/public/session gets a bill block | html-to-image | none |
| M15 History | 012 | /admin/history | none | none |
| M16 CSV export | none | GET /api/admin/export/bills, GET /api/admin/export/daily | none | none |
| M17 V2 release | none | none | none | none |

## 5. Module M11: Fast menu foundation (feature F1)

**Goal:** the customer menu and later the public pages load fast. No visible behaviour change.

**Step 0:** verify the baseline (Section 0 rule 1) and record current Lighthouse numbers (steps for the owner if the tool cannot run it) in docs/performance-notes.md as the Before values.

**Cache design**

- Create ONE module src/lib/cache/index.ts that wraps the caching API of the installed Next.js version (for example unstable\_cache or the use cache directive) so version differences live in one file. Expose: cached(fn, keyParts, tags, revalidateSeconds) and invalidate(tags).
- Three tags per restaurant: menu:{restaurantId} (categories and items), settings:{restaurantId} (restaurant\_settings flags, tax and service charge, restaurant name and logo), site:{restaurantId} (restaurant\_profile, gallery, phone, address, name, logo). Fallback expiry 60 seconds for all.
- Cached loaders in src/lib/cache/loaders.ts: getMenuSnapshot(restaurantId), getSettingsSnapshot(restaurantId). They use the service-role client with explicit columns and return plain serialisable objects.
- Never cached: the table lookup by token, and the open session summary. These stay fresh from the database.
- If the cache layer throws, fall back to a direct database read; never fail the request because of the cache.

**Invalidation (mandatory)** add invalidate() calls to every admin server action that changes the data below. The helper src/lib/cache/invalidateRestaurant.ts takes the restaurant id and a list of kinds.

| Admin change | Invalidate |
| --- | --- |
| Menu items: create, edit, delete or archive, price, stock, image, popular; categories: add, rename, reorder, delete | menu |
| Settings: accept orders, payments, tax, service charge, approval, restaurant name, logo | settings and site |
| Restaurant phone or address (Settings or Restaurant page) | site |
| Restaurant page and gallery (M12) | site |

After invalidating, also revalidate the paths / and /menu when they exist.

**Customer menu path**

- Create ONE server function buildCustomerMenuPayload(slug, token) in src/lib/public/customerMenu.ts. It resolves the table (uncached, minimal columns), loads the cached snapshots, adds the fresh open-session summary and returns EXACTLY the existing response shape of GET /api/public/menu (types in src/types/public.ts). The API route calls it. The page /r/\[slug\] (server component) calls the same function when the URL has a valid t parameter and passes the result as initialData to the client app, which then skips its first fetch. When t is missing in the URL (token only in localStorage) the client fetches as before.
- Invalid token handling stays identical (generic INVALID\_TABLE state). Rate limiting on the API stays.
- The payload contains only fields the UI uses. Target size for 100 items: under 60 KB uncompressed.

**Front end**

- Images through next/image with a correct sizes attribute (card thumbnails about 96 to 120 CSS pixels wide), quality 70, priority only for the first 2 visible images, lazy for the rest. Keep the Supabase host in remotePatterns. Uploads stay at most 800 pixels wide WebP (no change to the upload helper).
- Load ItemSheet and CartSheet with dynamic imports (loaded on first use). Keep the first-load JavaScript of /r/\[slug\] as small as practical and report its size from the build output.
- Fonts with next/font, display swap, only needed subsets.
- Do not add a service worker, a bundle analyzer or any library.

**Do not:** change the API response shape, the cart logic, designs or any ordering rule; cache anything that depends on the token or the open session; add migrations.

**Acceptance**

- Price and stock changes appear on a customer phone within 5 seconds of reload (test with the tags, then with the 60 second fallback disabled in a test).
- An order for an item made unavailable moments earlier is refused by place\_order.
- Response shape tests: the smoke script confirms GET /api/public/menu still contains no qr\_token, restaurant\_id or table\_id.
- docs/performance-notes.md has Before and After numbers from real runs.
- All V1 customer tests pass.

## 6. Module M12: Restaurant profile and page editor (feature F2)

### 6.1 Migration 010\_restaurant\_profile.sql

**Table restaurant\_profile** (exactly one row per restaurant)

- restaurant\_id uuid primary key references restaurants on delete cascade
- tagline text null, check length <= 120
- about text null, check length <= 1500
- features text\[\] not null default empty, check cardinality <= 12 (each tag max 30 characters enforced in the app)
- map\_url text null, check starts with https:// and length <= 500
- whatsapp text null, check digits only, 8 to 15 characters
- instagram\_url text null and facebook\_url text null, each check starts with https:// and length <= 300
- timings jsonb not null default empty object, check jsonb\_typeof is object
- gstin text null, check matches the 15 character GSTIN pattern
- fssai text null, check exactly 14 digits
- bill\_prefix text not null default SD, check 1 to 6 characters of A to Z and 0 to 9
- bill\_footer text null, check length <= 120
- tax\_label text not null default Tax, check in (Tax, GST)
- show\_gst\_split boolean not null default false
- public\_menu\_enabled boolean not null default true
- public\_menu\_show\_prices boolean not null default true
- public\_menu\_hide\_unavailable boolean not null default false
- landing\_enabled boolean not null default true
- business\_day\_start time not null default 00:00
- created\_at and updated\_at timestamptz (set\_updated\_at trigger on update)
- A trigger on restaurants AFTER INSERT creates the profile row with defaults. The migration also inserts a profile row for every existing restaurant.

**timings JSON shape** keys mon, tue, wed, thu, fri, sat, sun; each value is either {closed: true} or {open: HH:MM, close: HH:MM} in 24 hour format. A close time earlier than the open time means it closes after midnight. The application validates the shape with zod; an empty object means timings are not set.

**Table restaurant\_gallery**: id uuid primary key, restaurant\_id uuid references restaurants on delete cascade, image\_url text not null, sort\_order integer not null default 0, created\_at. Index on (restaurant\_id, sort\_order). A trigger refuses an 11th row for a restaurant with the exception GALLERY\_FULL.

**Security:** row level security ON for both tables. For authenticated users: restaurant\_profile select and update when is\_member; restaurant\_gallery select, insert, update, delete when is\_member. No policies for anon. Matching grants. Gallery files live in the existing bucket at {restaurant\_id}/gallery/{uuid}.webp (the existing storage policy already allows this path).

**Checks file** supabase/tests/m12\_checks.sql (BEGIN ... ROLLBACK, PASS or FAIL notices): profile row auto-created for a new restaurant and backfilled for existing ones; constraint refusals (http map link, bad GSTIN, 13 features, bad bill prefix); GALLERY\_FULL on the 11th photo; a member of restaurant A cannot read or update restaurant B profile or gallery; anon has no access.

### 6.2 Application

- Page /admin/settings/restaurant-page (server component loads, client form saves) plus a card on /admin/settings that links to it. Follow the Stitch design.
- Server action saveRestaurantPage validates with zod and updates restaurant\_profile, and also restaurants.phone and restaurants.address (the same columns Settings edits, so there is one source of truth). Settings keeps editing those same columns. Restaurant name, logo and slug are not edited here (slug is never editable).
- WhatsApp is stored as digits only. Links must start with https://. Instagram links must be on instagram.com and Facebook links on facebook.com or fb.com; the map link must be https and may be any host. Reject anything else.
- Gallery: compress in the browser to at most 1200 pixels wide WebP, target under 250 KB, upload to {restaurant\_id}/gallery/{uuid}.webp, insert a restaurant\_gallery row; Up and Down buttons reorder by rewriting sort\_order; delete removes the row and the file (best effort).
- Save calls invalidate for the kinds in Section 5 (site, and settings when relevant).
- A View page button opens / in a new tab.
- src/types/site.ts defines PublicProfile and PublicGallery types with only public fields.

**Do not:** build the public pages (M13), bills (M14), or add fields that are not listed. Do not duplicate phone or address into the profile table.

**Acceptance:** PRD F2 criteria; m12\_checks.sql 0 FAILED; saving updates the public cache tags.

## 7. Module M13: Public website (features F3 and F4)

**Default restaurant**

- src/lib/public/site.ts: getDefaultRestaurant() reads DEFAULT\_RESTAURANT\_SLUG (required in production, validated in src/lib/env.ts) and resolves the active restaurant by slug. getPublicSiteData() returns: restaurant (name, logo\_url, phone, address), profile (public fields only: tagline, about, features, map\_url, whatsapp, instagram\_url, facebook\_url, timings, fssai, public menu switches, landing\_enabled), gallery (image\_url, sort\_order), popularItems (up to 8: name, description, price\_paise, image\_url, is\_veg; only is\_popular, is\_available and not archived). getPublicMenuData() returns categories and items with the same allow-listed fields (no ids; use stable keys such as category and item positions).
- All loaders use the cache wrapper with tags menu and site (and settings where name or logo is used).
- If the setting is missing or the slug does not exist: render a friendly Website not set up yet page, log a short server warning, do not crash.

**Routes**

- / : landing page, server rendered from cached data (route group src/app/(public)/...). Sections and rules from PRD F3. If landing\_enabled is false, redirect to /menu when the public menu is on, otherwise render a minimal Scan the QR code on your table page.
- /menu : read-only menu (PRD F4). Client part only for search, category chips (scroll to section, active chip follows scroll) and the veg-only filter. No cart code, no token code and no call to /api/public/\* from these pages.
- Open now: the server renders the timings table; a tiny client component computes the Open now or Closed chip in Asia/Kolkata (so the cached page never shows a stale chip). Handle closing after midnight.
- Contact buttons: tel:{phone}, https://wa.me/{whatsapp digits}, the stored map link, social links (open in a new tab with rel noopener noreferrer).
- SEO: generateMetadata from the profile (title, description, canonical using NEXT\_PUBLIC\_APP\_URL, Open Graph image from the first gallery image or the logo); JSON-LD of type Restaurant (name, url, telephone, address, openingHoursSpecification, image, hasMenu pointing to /menu) built safely (Section 3); src/app/sitemap.ts listing / and /menu (only when enabled); robots updated per Section 3.
- Hero and gallery images use next/image with the Supabase host allowed; the first image has priority; everything else lazy.
- A footer on both pages with the Privacy link and the FSSAI number when set.
- Revalidation: tags menu, settings and site; fallback 300 seconds for the pages.
- Design: follow design/public. The layout must not reuse the admin or customer shells.

**Do not:** show order, cart or payment controls; expose ids, tokens, upi\_id, gstin or customer data; add a login; add libraries; add API routes for the public site (server rendering only).

**Acceptance:** PRD F3 and F4 criteria; smoke script extended: / and /menu return 200, contain no qr\_token, restaurant\_id, table\_id, upi\_id or gstin strings, robots.txt allows / and /menu and blocks /admin, /api and /r, sitemap.xml lists / and /menu; Lighthouse mobile scores recorded in docs/performance-notes.md.

## 8. Module M14: Bills (feature F5)

### 8.1 Migration 011\_bills.sql

- **Table bill\_counters**: restaurant\_id uuid primary key references restaurants on delete cascade; last\_no integer not null default 0. Row level security ON with no policies; all privileges revoked from public, anon and authenticated.
- **table\_sessions** gets two columns: bill\_no integer and bill\_prefix text. Backfill: for every restaurant number the existing sessions 1..n ordered by (opened\_at, id), set bill\_prefix from restaurant\_profile.bill\_prefix (SD if missing), set bill\_counters.last\_no to the highest number, then make both columns NOT NULL and add UNIQUE (restaurant\_id, bill\_no).
- **Trigger assign\_bill\_no** (SECURITY DEFINER, BEFORE INSERT on table\_sessions): increments bill\_counters for the restaurant (insert with last\_no 1 on conflict update last\_no + 1, returning the new value), sets NEW.bill\_no, and sets NEW.bill\_prefix from the restaurant profile at that moment (SD if missing). place\_order and every other V1 function stay UNCHANGED.
- **Function bill\_label(p\_prefix text, p\_no integer) returns text**, IMMUTABLE: the prefix, a hyphen, and the number left-padded with zeros to 6 digits (SD-000123). The TypeScript helper formatBillLabel in src/lib/bill/format.ts must produce exactly the same text.
- **Function admin\_bill\_detail(p\_session\_id uuid) returns jsonb**. SECURITY DEFINER, checks is\_member of the session’s restaurant (FORBIDDEN, NOT\_FOUND). Counted orders are those with status not in (cancelled, pending\_approval), the same rule as session\_summary. Shape:
  - bill: session\_id, label, status (open or closed), opened\_at, closed\_at, table\_label
  - restaurant: name, address, phone, logo\_url, gstin, fssai, bill\_footer, tax\_label, show\_gst\_split, tax\_enabled, tax\_percent, prices\_include\_tax
  - lines: array of {name, unit\_price\_paise, quantity, amount\_paise}, merged by (name\_snapshot, unit\_price\_paise) over counted orders, ordered by first order time then name
  - orders: array of {order\_no, status, created\_at, note, total\_paise, items: \[{name, quantity, unit\_price\_paise, note}\]} for ALL orders of the session (the History drawer needs cancelled ones too)
  - totals: subtotal\_paise, service\_paise, tax\_paise, bill\_paise, paid\_paise, cash\_paise, upi\_paise, balance\_paise, payment\_status (unpaid, part\_paid, paid, or no\_charge when bill\_paise is 0)
  - payments: array of {method, status, amount\_paise, confirmed\_at, created\_at}
- Grants: REVOKE from public and anon, GRANT EXECUTE to authenticated for admin\_bill\_detail; bill\_label is executable by authenticated.

**Checks file** supabase/tests/m14\_checks.sql: numbers are sequential per restaurant and independent between restaurants; no duplicates; a later change of bill\_prefix does not change existing bills; bill\_label format; admin\_bill\_detail totals equal session\_summary for the same session; cancelled and pending\_approval orders are excluded from lines and totals; identical items at the same price merge and at different prices stay separate; FORBIDDEN for a non-member; anon cannot execute; authenticated cannot read bill\_counters.

### 8.2 Application

- **BillSheet** (src/components/bill/BillSheet.tsx): a purely presentational receipt for sizes thermal80, thermal58 and a4. **BillDialog** (src/components/bill/BillDialog.tsx): preview, size selector (remembered in localStorage under scandhaba.billSize), buttons Print, Download PDF, Download JPG.
- **Display model** in src/lib/bill/format.ts (pure functions, with worked examples written in docs/bill-notes.md): tax mode is added when bill = subtotal + service + tax, included when bill = subtotal + service, otherwise mixed (show a plain Tax line and the authoritative Total). With show\_gst\_split on, CGST = floor(tax / 2) and SGST = tax minus CGST; the percentage text (half of tax\_percent each) is printed only in split mode and comes from the current setting (known limitation). Payment lines show confirmed payments by method; balance due appears when above 0; stamp PAID, PART PAID or UNPAID (nothing for No charge). A line Provisional bill appears while the session is open. The footer message appears when set. Item notes are not printed.
- **Print:** inject a style element with @page (80mm auto, 58mm auto, or A4 with 10mm margin; margin 0 for thermal), print only the element with id bill-print-root, then call window.print().
- **JPG:** html-to-image toJpeg on the BillSheet node, white background, quality 0.95, pixel ratio 3 for thermal and 2 for A4, after document.fonts.ready. Retry once if the first render is blank (a known Safari quirk). The logo is loaded with crossOrigin anonymous; if it fails, export without it.
- **PDF:** render the same image and place it in a jsPDF page: thermal pages are 80 or 58 mm wide with the height from the image ratio; A4 pages use width 190 mm at 10 mm margins and continue on extra pages by drawing the image with a vertical offset. The PDF is image based (not text selectable) on purpose, so the rupee sign and Hindi item names always render correctly.
- File names are the bill label with .pdf or .jpg.
- **Admin Orders:** a Bill button on each table card opens BillDialog; data comes from a server action getBillDetail(sessionId) that calls admin\_bill\_detail with the session-bound client.
- **Customer Status:** GET /api/public/session gains a block session.bill with: label (computed from table\_sessions.bill\_prefix and bill\_no), opened\_at, and restaurant {name, address, phone, gstin, fssai, footer, tax\_label, show\_gst\_split, tax\_percent}. These business details are printed on the customer’s own bill, so this is the ONLY public endpoint allowed to return gstin and fssai. The Status screen builds the bill from the data it already has (orders, totals, payments summary) and shows Download bill only when payment\_status is paid. The bill data stays in memory so the button still works on the Thank you screen if staff closes the table.
- Add html-to-image as the only new dependency.

**Do not:** change place\_order or any V1 function; add discounts, round-off or per-order bills; store generated files on the server; show gstin on the public website.

**Acceptance:** PRD F5 criteria; m14\_checks.sql 0 FAILED; PDF and JPG checked on Android Chrome, iPhone Safari and desktop Chrome with the rupee sign and a Hindi item name.

## 9. Module M15: History (feature F6)

### 9.1 Migration 012\_history.sql

**Indexes:** table\_sessions(restaurant\_id, opened\_at desc) and orders(restaurant\_id, created\_at desc).

**Business-day window (internal helper):** for a restaurant and dates from and to, start = (from + business\_day\_start) as an Asia/Kolkata time, end = (to + 1 day + business\_day\_start) as an Asia/Kolkata time, end exclusive. A session belongs to the window when table\_sessions.opened\_at is inside it (orders use orders.created\_at). business\_date of a session = the date of (opened\_at in Asia/Kolkata minus business\_day\_start). Queries compare timestamps against the window so the indexes are used.

**Shared internal helper** history\_sessions(...) aggregates one row per session with the same counted-order and confirmed-payment rules as admin\_bill\_detail. Both the list and the totals functions select from it so they cannot disagree. It is not executable by authenticated.

**Public (authenticated) functions**, all SECURITY DEFINER, is\_member check first (FORBIDDEN), validation errors raised as INVALID\_RANGE (from after to), RANGE\_TOO\_LARGE (more than 366 days), INVALID\_FILTER (unknown filter value, limit outside 1 to 100, negative offset):

1. **admin\_history\_bills(p\_restaurant\_id uuid, p\_from date, p\_to date, p\_status text default all, p\_payment text default all, p\_method text default all, p\_table\_id uuid default null, p\_limit integer default 25, p\_offset integer default 0, p\_include\_items boolean default false, p\_sort text default desc)** returns rows: session\_id, bill\_label, business\_date, opened\_at, closed\_at, status, table\_label, orders\_count, order\_numbers (integer array of counted orders, ascending), items\_count (sum of quantities), items\_summary (text like 2x Butter Naan; 1x Dal Makhani, max 500 characters, null unless p\_include\_items), subtotal\_paise, service\_paise, tax\_paise, bill\_paise, paid\_paise, cash\_paise, upi\_paise, balance\_paise, payment\_status (unpaid, part\_paid, paid, no\_charge). Order by opened\_at then session id in the direction of p\_sort (asc or desc).
2. **admin\_history\_bills\_totals(same filter parameters, without limit, offset, include and sort)** returns one row: bills\_count, bills\_total\_paise, paid\_total\_paise, cash\_total\_paise, upi\_total\_paise, unpaid\_total\_paise (sum of balance\_paise). It covers ALL bills matching the filters.
3. **admin\_history\_orders(p\_restaurant\_id, p\_from, p\_to, p\_status default all, p\_table\_id default null, p\_limit default 25, p\_offset default 0)** returns order\_id, order\_no, bill\_label, session\_id, table\_label, created\_at, status, items\_summary, total\_paise, newest first. **admin\_history\_orders\_totals(...)** returns matching\_count, counted\_count, counted\_total\_paise (counted means not cancelled and not pending\_approval).
4. **admin\_daily\_summary(p\_restaurant\_id, p\_from, p\_to)** returns one row per business day that has at least one bill, ascending: business\_date, bills\_count, orders\_count (counted), bills\_total\_paise, service\_paise, tax\_paise, cash\_paise, upi\_paise, unpaid\_paise.

**Filter meanings (exact):** status all, open or closed (the session status). payment: paid means payment\_status is paid; unpaid means balance\_paise above 0 (this includes part paid and never includes No charge); all means no payment filter. method: cash means at least one confirmed cash payment; upi means at least one confirmed upi\_counter or upi\_online payment; a mixed bill matches both. The totals always sum over the bills that match, so cash\_total plus upi\_total equals paid\_total.

**Checks file** supabase/tests/m15\_checks.sql with fixtures: the PRD acceptance example (Bill A Rs 500 cash, Bill B Rs 300 UPI, Bill C Rs 200 unpaid gives bills 1000, cash 500, UPI 300, unpaid 200); each filter; the method filter on a mixed bill; the invariant cash plus upi equals paid; a No charge bill; the business-day boundary (a session opened at 01:00 IST with business\_day\_start 04:00 belongs to the previous day); INVALID\_RANGE, RANGE\_TOO\_LARGE and INVALID\_FILTER; pages never repeat or skip rows and totals do not depend on limit or offset; daily summary rows add up to the totals; FORBIDDEN for another restaurant; anon cannot execute any function.

**Development seed** supabase/dev/seed\_history\_demo.sql: only for the demo restaurant (it refuses to run for any other slug), creates about 30 sessions over 10 days with cash, UPI, mixed, part paid, unpaid and cancelled-only bills so the screens and exports can be tested. Never run in production. A matching cleanup script removes exactly those rows.

### 9.2 Application

- Page /admin/history (server component for the first load, client filters). Tabs Bills and Orders. All filters live in the URL query so a view can be bookmarked.
- Filter bar: date presets (Today, Yesterday, Last 7 days, This month, Custom range), status, payment, method, table. On phones the filters open in a bottom sheet.
- Bills table columns as in PRD F6. The totals row is sticky at the bottom of the table on desktop and a summary card on phones. Fetch rows and totals in parallel. Show skeletons, empty states and errors with Retry. A Refresh button; no realtime.
- Row tap opens the detail drawer (admin\_bill\_detail): orders with items and notes, payments, and the BillDialog buttons (Print, PDF, JPG).
- Pagination 25 per page (previous and next, page number in the URL).
- Customer phone numbers are never selected or shown.
- The Export menu from M16 sits in the page header (a disabled placeholder until M16).
- Add History to the admin navigation (bottom bar and sidebar) per Section 2.

**Do not:** compute totals in the browser; add charts or analytics; add realtime; change V1 functions.

**Acceptance:** PRD F6 criteria; m15\_checks.sql 0 FAILED; with the development seed the totals row matches a manual sum for at least two different filter combinations; the page opens in under 2 seconds with about 5000 bills (test with generated data).

## 10. Module M16: CSV export (feature F7)

**Routes** (Node runtime, no caching)

- GET /api/admin/export/bills?from=YYYY-MM-DD&to=YYYY-MM-DD&status=&payment=&method=&table=
- GET /api/admin/export/daily?from=YYYY-MM-DD&to=YYYY-MM-DD

Both require a logged-in admin: verify the user with the session-bound client, derive the restaurant with getAdminContext (never from the query), return 401 or 403 otherwise. Validate parameters with zod (the same enums as the SQL filters) and return 400 with a plain message. Before streaming the bills file call admin\_history\_bills\_totals; if bills\_count is above 20000 return 413 with the message Too many bills, choose a shorter range. The Daily summary file uses the date range only; the status, payment, method and table filters do not apply to it (the button says so).

**Streaming:** build the CSV in a ReadableStream, fetching admin\_history\_bills with p\_limit 100, p\_sort asc and p\_include\_items true page by page. Headers: Content-Type text/csv; charset=utf-8, Content-Disposition attachment with the file name `scandhaba-bills_{from}_to_{to}.csv` or `scandhaba-daily_{from}_to_{to}.csv`, Cache-Control no-store.

**Format rules:** UTF-8 with a byte order mark, CRLF line endings, header row in English. A field containing a comma, a double quote or a line break is wrapped in double quotes and inner quotes are doubled. Text fields that start with =, +, - or @ (or a tab or carriage return) get a leading apostrophe so spreadsheets never run them as formulas. Money columns are plain rupee numbers with 2 decimals, a dot separator, no symbol and no thousands separator. Dates are YYYY-MM-DD and date times YYYY-MM-DD HH:mm in Asia/Kolkata. No customer name or phone is exported. There is no totals row (the file contains data rows only).

**Bills CSV columns, in this order:** Bill No, Business Date, Opened At, Closed At, Table, Status, Orders, Order Numbers (space separated), Items, Subtotal, Service Charge, Tax, Bill Total, Cash Paid, UPI Paid, Balance, Payment Status.

**Daily summary CSV columns, in this order:** Business Date, Bills, Orders, Bills Total, Service Charge, Tax, Cash, UPI, Unpaid.

**UI:** on /admin/history an Export button with the choices Today, Yesterday, Pick a date and Custom range, and for each a choice of Bills CSV or Daily summary CSV. The Bills CSV uses the filters currently selected on the Bills tab. Downloads start through a normal link to the route (the login cookie authenticates it). Show a clear message on 413 and 400.

**Do not:** add a CSV or ZIP library; export phone numbers; add other report types.

**Acceptance:** PRD F7 criteria; for the development seed the sum of Bill Total in the Bills CSV equals Bills total in the History totals row and the Daily summary rows add up to the same value; a customer note starting with = is neutralised; both files open correctly in Excel and Google Sheets with the rupee amounts as numbers.

## 11. Module M17: V2 release and verification

- Update the smoke script (scripts/smoke.mjs): /, /menu, /robots.txt, /sitemap.xml respond as in Sections 3 and 7; public pages and the customer menu API contain none of qr\_token, restaurant\_id, table\_id, upi\_id, gstin; /api/public/session shows gstin and fssai only inside session.bill; security headers are present on the new pages.
- Confirm that V1 rate limits still cover the public write endpoints and that /api/public/session still has its limits. No new public API routes exist.
- Run all SQL check files in order: m12, m14, m15 (plus the V1 files) and confirm 0 failures.
- Full V1 regression by hand: scan QR, order, status changes, UPI claim and confirm, Mark as Paid, Close Table, new session at the same table; and the V2 checks of the PRD release checklist.
- Security review update in docs/security-review.md for the new tables, functions and routes (list each new function with its grants).
- Real-device tests: bill print, PDF and JPG on Android Chrome and iPhone Safari; a thermal printer test if available; CSV in Excel and Google Sheets.
- Production release order: back up the production database; apply migrations 010, 011, 012 in order (011 changes table\_sessions, so take the backup first); set DEFAULT\_RESTAURANT\_SLUG in Vercel; redeploy; run the smoke script against production; run Lighthouse and record the numbers; check that the public site shows the real restaurant.
- Update CLAUDE.md and the docs folder (Section 13).

## 12. Testing summary

| Module | SQL checks | Other checks |
| --- | --- | --- |
| M11 | none | smoke response shape, cache invalidation test, Lighthouse before and after |
| M12 | m12\_checks.sql | save and refresh test of every field, invalid value refusals |
| M13 | none | smoke for /, /menu, robots, sitemap; no-leak check; Lighthouse; open now after midnight test |
| M14 | m14\_checks.sql | print, PDF, JPG on three browsers; totals equal admin card and History row |
| M15 | m15\_checks.sql | seed data manual sums; 5000 bill speed test |
| M16 | none | CSV totals equal History totals; formula guard; Excel and Sheets open test |
| M17 | all | full regression and production verification |

## 13. Documents and workspace cleanup

- Export these two documents into the project as docs/PRD\_V2.md and docs/TRD\_V2.md. Delete the Version 1 PRD and TRD files from docs/.
- Update CLAUDE.md and AGENTS.md: the PRD\_V2 and TRD\_V2 files are the source of truth; if a prompt conflicts with them, follow the TRD and ask the owner. Add the rules of Section 0 and the new design folder design/public.
- Keep the existing notes files (db-notes, order-notes, customer-notes, orders-admin-notes, payment-notes, qr-notes, menu-notes, design-notes, rate-limit-notes, security-review, deployment, launch-checklist, onboarding). Fix any line in them that points to the old PRD or TRD.
- Each V2 module adds one notes file: performance-notes, restaurant-page-notes, public-site-notes, bill-notes, history-notes, export-notes.

## 14. Technical decisions, known limitations and risks

| Id | Decision or limitation |
| --- | --- |
| T1 | One cache wrapper hides Next.js version differences; three tags (menu, settings, site) cover everything |
| T2 | Public pages are server rendered with no public API routes, which keeps the attack surface small |
| T3 | History, totals, daily summary and bill detail are SQL functions so list, totals and exports share one definition |
| T4 | Bill numbers are assigned by a trigger at session creation, so place\_order stays unchanged |
| T5 | PDF is image based; text is not selectable but symbols and Hindi always render correctly |
| T6 | Navigation has five items; the Restaurant page lives inside Settings |
| L1 | Bill series and GST invoice wording must be confirmed by the restaurant’s accountant before relying on them for tax; this software does not give tax advice |
| L2 | In GST split mode the percentage on the bill comes from the current tax setting |
| L3 | Changing the business day start time changes which day older bills appear under in History and exports (bills themselves do not change) |
| L4 | Public pages can be up to 60 to 300 seconds stale in the worst case if invalidation fails; ordering is never affected |
| L5 | html-to-image can behave differently on iPhone Safari; real-device tests are mandatory |
| L6 | Offset pagination is fine for thousands of bills; revisit only if the data grows far beyond that |
| L7 | Image delivery limits and costs of the hosting plan must be checked on the current Vercel and Supabase plans |
