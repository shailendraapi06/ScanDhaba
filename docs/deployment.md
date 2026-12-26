# ScanDhaba — Production Deployment Guide (V2)

Step-by-step instructions to deploy or upgrade ScanDhaba **Version 2** on **Vercel + Supabase (Production)**. Keep development and production completely separate.

> **Golden rule:** Never run `005_seed_demo.sql` or **anything under `supabase/dev/`** in production.

---

## 1. GitHub Repository (Private)

1. Push the project to a **private** GitHub repository.
2. Double-check that `.env*`, real onboarding SQL copies containing emails/phones, `user_ui/`, and `admin_ui/` are **NOT** committed.
3. Never commit secrets, real `SUPABASE_SERVICE_ROLE_KEY`, real `RATE_LIMIT_SALT`, real UPI IDs, real GSTINs, or owner emails.

---

## 2. Create a Separate Production Supabase Project (New Installs Only)

1. In Supabase Dashboard, create a **new** project (do **not** reuse your dev project).
2. Choose **Region: South Asia (Mumbai) — `ap-south-1`** (closest to Indian users).
3. Save the generated database password in a password manager.
4. Once provisioned, open **Project Settings → API** and copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly server-side!)

---

## 3. Recommended V2 Production Release Order

Follow this exact sequence every time:
1. **Back up** the production database.
2. **Apply database migrations** (before deploying code — see Section 4).
3. **Set environment variables** in Vercel (`DEFAULT_RESTAURANT_SLUG` — see Section 7).
4. **Deploy** the new Vercel build.
5. **Run the production smoke script** (see Section 10).
6. **Complete Section D** of `docs/v2-release-checklist.md`.

---

## 4. Backup & Database Migrations (Exact Order)

### 4.1 Backup BEFORE Running Migrations (Mandatory)
1. Open **Supabase Dashboard → Database → Backups**.
2. Trigger a manual backup (or export a `pg_dump` snapshot) and confirm it finished **before** running any SQL.
3. Note the timestamp and previous working Vercel deployment ID in case you need to roll back.

### 4.2 Upgrading an Existing V1 Production Database (already on `001`–`009`)
Open **Supabase SQL Editor** and run these files **one by one, in this exact order**:
1. `supabase/migrations/010_restaurant_profile.sql`
2. *(Optional — set custom bill prefix BEFORE `011`)*
   Migration `011` backfills existing sessions using whatever `bill_prefix` is currently stored in `restaurant_profile` (default `SD`). If your restaurant wants a different prefix for existing bills, run this **between `010` and `011`**:
   ```sql
   UPDATE public.restaurant_profile
   SET bill_prefix = 'YOURPREFIX' -- 1 to 6 uppercase letters or digits
   WHERE restaurant_id = (
     SELECT id FROM public.restaurants WHERE slug = 'your-real-restaurant-slug'
   );
   ```
3. `supabase/migrations/011_bills.sql`
4. `supabase/migrations/012_history.sql`

### 4.3 Brand-New Production Database
Run **one by one, in this exact order**:
1. `supabase/migrations/001_schema.sql`
2. `supabase/migrations/002_functions_views.sql`
3. `supabase/migrations/003_rls_grants_realtime.sql`
4. `supabase/migrations/004_storage.sql`
5. **SKIP `005_seed_demo.sql`** (demo seed — never run in production!)
6. **SKIP `006_link_admin_user.sql.example`** (replaced by `docs/onboarding.md`)
7. `supabase/migrations/007_admin_order_functions.sql`
8. `supabase/migrations/008_claim_upi_payment.sql`
9. `supabase/migrations/009_rate_limits.sql`
10. `supabase/migrations/010_restaurant_profile.sql`
11. *(Optional)* Update `bill_prefix` on `restaurant_profile` if onboarding before `011`.
12. `supabase/migrations/011_bills.sql`
13. `supabase/migrations/012_history.sql`

**Never run** anything under `supabase/dev/` (`reset.sql`, `seed_history_demo*.sql`, `seed_history_perf*.sql`) or `supabase/seed_demo_profile.sql` in production.

### 4.4 Why Migrations Run BEFORE Deploying Code
Migrations `010`, `011`, and `012` are **additive and backward-compatible** with the old V1 app code:
- V1 never queries `restaurant_profile`, `restaurant_gallery`, `bill_counters`, or the new History/Bill RPCs.
- Trigger `trg_table_sessions_assign_bill_no` automatically fills `bill_no` and `bill_prefix` for any new `table_sessions` row inserted by V1's `place_order()`.
- Deploying V2 code *before* running migrations would fail on missing tables/columns/RPCs.

> **Verify permissions:** If you ever see `permission denied for table ...` from `service_role`, run explicit `GRANT`s to `service_role` on `public` tables/sequences/functions in the SQL Editor (or check project defaults).

---

## 5. Create Admin User & Onboard Restaurant

Follow `docs/onboarding.md`:
1. Create the owner user in **Authentication → Users** (Auto Confirm **ON**).
2. Run your filled copy of `supabase/onboarding/new_restaurant.sql.example` (never commit real emails/phones).
3. Run `supabase/tests/m12_checks.sql`, `m14_checks.sql`, `m15_checks.sql` (plus V1 checks) on **dev/staging** first to confirm `0 FAILED`. (`m8_checks`/`m9_checks`/`m15` demo seeds expect `demo-dhaba`.)

---

## 6. Supabase Auth Settings

Open **Authentication → Providers / Settings**:
- **Disable public signups** (*Allow new users to sign up* → **OFF**).
- **Site URL:** `https://your-production-domain.com`
- **Minimum password length:** `8` or higher (recommended `10+`).

---

## 7. Vercel Project Setup & Environment Variables

1. Go to Vercel → **Add New Project** → import your private GitHub repo (Framework Preset: **Next.js**; `prebuild` runs `npm run check:secrets` automatically).
2. **Environment Variables for Production:**
   - `NEXT_PUBLIC_SUPABASE_URL` — production Supabase URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — production anon key
   - `SUPABASE_SERVICE_ROLE_KEY` — production service-role key (**never** expose to browser)
   - `NEXT_PUBLIC_APP_URL` — exact live HTTPS URL (e.g. `https://app.scandhaba.in`), **no trailing slash**, **no localhost**. (Hard error in Vercel Production if invalid.)
   - `RATE_LIMIT_SALT` — random secret (32+ chars):
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
   - `DEFAULT_RESTAURANT_SLUG` — **NEW in V2 (server-only, NO `NEXT_PUBLIC_` prefix):** the exact slug of the **real** restaurant shown on `/` and `/menu` (never `demo-dhaba` in production). Hard error in Vercel Production if missing.
3. **Preview deployments warning:** Under Vercel Environment Variables, configure **Preview** to use your **development** Supabase project URL, anon key, service-role key, salt, and dev slug — **never** point Preview deployments at the production database!
4. **Build-time note:** Whenever you change `NEXT_PUBLIC_APP_URL`, trigger a **Redeploy** (and uncheck *Use existing Build Cache* if needed).
5. **Function Region:** Under **Project Settings → Functions → Region**, choose **Mumbai (`bom1`)** if available on your plan.

---

## 8. Custom Domain Setup

1. Go to Vercel → **Settings → Domains** → add your domain.
2. Add DNS records shown by Vercel at your registrar.
3. Update `NEXT_PUBLIC_APP_URL` in Vercel AND **Site URL** in Supabase Auth to match.
4. **Redeploy** Vercel.
5. Open `/admin/qr` from the live custom domain before printing physical QR codes.

---

## 9. Vercel Firewall (Recommended Outer Layer)

Public API writes have DB rate limits and read APIs have per-instance memory limits. Public SSR pages (`/` and `/menu`) have **no** app-level rate limit (they rely on Next.js caching). In **Vercel → Firewall → Configure**:
- Rate-limit `/api/public/orders` and `/api/public/payments/upi-claim` (e.g. `60` req / min / IP → Challenge or 429).
- Rate-limit `/api/public/*` broadly (e.g. `1200` req / min / IP).
- Rate-limit `/` and `/menu` (e.g. `120`–`300` req / min / IP → Challenge) to absorb scraper or bot spikes against SSR/cache misses.

---

## 10. Production Smoke Test & Monitoring

Run from your shell (never commit env vars):
```bash
SMOKE_BASE_URL=https://your-production-domain.com \
SMOKE_SLUG=your-real-restaurant-slug \
SMOKE_TOKEN=your-valid-table-qr-token \
SMOKE_GSTIN=optional-real-gstin \
npm run smoke
```
Confirm every line prints `PASS` (`0 FAILED`).

Uptime monitor targets:
- `https://your-production-domain.com/api/health` — expects HTTP `200` and `{ "ok": true }` (zero DB usage, ping every 1–5 min).
- Optional hourly deeper check: `https://your-production-domain.com/health` (shows plain `"OK"` in production).

---

## 11. Rollback Plan

Migrations `010`, `011`, and `012` only **add** tables, columns, indexes, triggers, and RPCs — they do not alter or remove any V1 behavior, and the `assign_bill_no` trigger keeps working seamlessly with V1 code.

1. **Standard rollback (recommended):** In **Vercel → Deployments**, promote/redeploy the **previous working V1 deployment**. Leave the database as-is — no data is lost and V1 continues taking orders normally.
2. **Restoring the backup (last resort only):** Only restore your pre-migration Supabase backup if database integrity itself is compromised. **Warning:** restoring a backup permanently loses all orders, bills, and payments created after the backup timestamp.
3. **Removing V2 database objects manually (rarely needed):**
   - `012_history.sql`: safe to leave or drop its 5 `admin_*` RPCs, 2 internal helpers, and 2 indexes (nothing in V1 references them).
   - `011_bills.sql`: **cannot** simply be dropped if you want to keep bill numbers generated while V2 was live; would require dropping `admin_bill_detail`, `bill_label`, trigger `trg_table_sessions_assign_bill_no`, `assign_bill_no`, columns `bill_no`/`bill_prefix`, and `bill_counters`.
   - `010_restaurant_profile.sql`: dropping `restaurant_profile` and `restaurant_gallery` permanently loses all owner-entered Restaurant Page content, GSTIN/FSSAI, timings, and gallery rows. *(Do NOT run destructive drops unless you have an explicit verified backup and truly intend to wipe V2 data.)*

---

## 12. Plan Limits & Commercial Terms Check

Before serving paying restaurants, confirm current pricing and limits on both:
- **Vercel:** verify commercial SaaS terms (Pro vs Hobby), bandwidth/image optimization limits, function invocations, Firewall rules, and region (`bom1`).
- **Supabase:** verify free-tier project pausing (inactive free projects pause automatically!), DB size, Storage bandwidth, Realtime connections, and automated backups (Pro plan).
