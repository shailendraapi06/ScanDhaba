# ScanDhaba — Production Deployment Guide

Step-by-step instructions to deploy ScanDhaba to **Vercel + Supabase (Production)**. Keep development and production completely separate.

## 1. GitHub Repository (Private)

1. Push the project to a **private** GitHub repository.
2. Double-check that `.env.local`, `docs/` (if containing private notes), `user_ui/`, `admin_ui/`, and any real onboarding SQL copies containing emails/phones are **NOT** committed (`.gitignore` already excludes `.env*`).
3. Never commit secrets, real `SUPABASE_SERVICE_ROLE_KEY`, real `RATE_LIMIT_SALT`, real UPI IDs, or owner emails.

## 2. Create a Separate Production Supabase Project

1. In Supabase Dashboard, create a **new** project (do **not** reuse your dev project).
2. Choose **Region: South Asia (Mumbai) — `ap-south-1`** (closest to Indian users).
3. Save the generated database password in a password manager.
4. Once provisioned, open **Project Settings → API** and copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly server-side!)

## 3. Run Database Migrations (Exact Order)

Open **Supabase SQL Editor** and run these files **one by one, in order**:

1. `supabase/migrations/001_schema.sql`
2. `supabase/migrations/002_functions_views.sql`
3. `supabase/migrations/003_rls_grants_realtime.sql`
4. `supabase/migrations/004_storage.sql`
5. **SKIP `005_seed_demo.sql`** — do **NOT** run demo seed data in production!
6. **SKIP `006_link_admin_user.sql.example`** — replaced by onboarding in Step 4 below.
7. `supabase/migrations/007_admin_order_functions.sql`
8. `supabase/migrations/008_claim_upi_payment.sql`
9. `supabase/migrations/009_rate_limits.sql`

> **Verify permissions:** If you ever see `permission denied for table ...` from `service_role`, run explicit `GRANT`s to `service_role` on `public` tables/sequences/functions in the SQL Editor (or check project defaults).

## 4. Create Admin User & Onboard First Restaurant

Follow `docs/onboarding.md`:
1. Create the owner user in **Authentication → Users** (Auto Confirm **ON**).
2. Run your filled copy of `supabase/onboarding/new_restaurant.sql.example`.
3. Optionally verify `m8_checks.sql`, `m9_checks.sql`, and `m10_checks.sql` only on **dev/staging** (note `m8_checks`/`m9_checks` expect `demo-dhaba` from `005`). Run `m10_checks.sql` safely on prod too — it uses random UUID keys inside `BEGIN ... ROLLBACK`.

## 5. Supabase Auth Settings

Open **Authentication → Providers / Settings**:
- **Disable public signups** (*Allow new users to sign up* → **OFF**). Only you create restaurant admin accounts.
- **Site URL:** `https://your-production-domain.com` (your custom domain or final Vercel domain).
- **Minimum password length:** `8` or higher (recommended `10+`).
- **Session / JWT:** leave defaults unless required.

## 6. Vercel Project Setup

1. Go to Vercel → **Add New Project** → import your private GitHub repo.
2. Framework Preset: **Next.js** (leave build/output defaults; `prebuild` automatically runs `npm run check:secrets`).
3. **Environment Variables** (set for **Production**):
   - `NEXT_PUBLIC_SUPABASE_URL` — production Supabase URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — production anon key
   - `SUPABASE_SERVICE_ROLE_KEY` — production service-role key (**never** expose to browser)
   - `NEXT_PUBLIC_APP_URL` — exact live HTTPS URL (e.g. `https://app.scandhaba.in`), **no trailing slash**, **no localhost**. (Build throws an error on Vercel Production if invalid.)
   - `RATE_LIMIT_SALT` — generate a long random secret (32+ chars), e.g.:
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
4. **Important:** `NEXT_PUBLIC_*` variables are baked in at **build time**. Whenever you change `NEXT_PUBLIC_APP_URL`, trigger a **Redeploy** (and uncheck *Use existing Build Cache* if needed).
5. **Function Region:** Under **Project Settings → Functions → Region**, choose **Mumbai (`bom1`)** if available on your plan, so Next.js API routes sit right next to your Supabase Mumbai database.

## 7. Custom Domain Setup

1. Go to Vercel → **Settings → Domains** → add your domain (e.g. `app.scandhaba.in`).
2. Add the DNS records shown by Vercel at your domain registrar.
3. Update `NEXT_PUBLIC_APP_URL` in Vercel AND **Site URL** in Supabase Auth to match the new domain.
4. **Redeploy** Vercel.
5. Open `/admin/qr` from the live custom domain before printing any physical QR codes.

## 8. Vercel Firewall (Recommended Extra Layer)

Database rate limits protect write APIs, and in-memory limits protect reads per instance. As an outer layer in **Vercel → Firewall → Configure**:
- Add a rate-limit rule on `/api/public/orders` and `/api/public/payments/upi-claim` (e.g. `60` requests / min / IP → Challenge or 429).
- Add a broad rule on `/api/public/*` (e.g. `1200` requests / min / IP) to absorb runaway bots or accidental DDoS before requests invoke serverless functions.

## 9. Uptime Monitoring

Point an external uptime monitor (e.g. UptimeRobot / Better Stack) at:
- `https://your-production-domain.com/api/health` — expects HTTP `200` and `{ "ok": true }` (zero DB usage, cheap to ping every 1–5 min).
- Optional deeper check once per hour: `https://your-production-domain.com/health` (shows plain `"OK"` in production).

## 10. Backups

- Enable **Daily Automated Backups** (and consider **Point-in-Time Recovery** once revenue grows) in Supabase Dashboard → **Database → Backups**.
- Periodically verify you can restore a backup onto a fresh staging project.

## 11. Plan Limits & Commercial Terms Check

Before selling ScanDhaba to paying restaurants, **check the current pricing, limits, and Terms of Service** on both:
- **Vercel:** verify whether commercial SaaS usage requires the **Pro** plan (Hobby is typically for personal/non-commercial projects), bandwidth/function invocation limits, and region selection (`bom1`).
- **Supabase:** verify **free-tier project pausing** (inactive free projects pause automatically!), database size, Storage bandwidth, Realtime concurrent connection limits, and daily backups availability (usually Pro plan).
