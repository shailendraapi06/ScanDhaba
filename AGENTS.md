# ScanDhaba — Project Instructions

> **Source of truth:** `docs/` contains the V2 PRD (`ScanDhaba V2 PRD Product Requirements Document.md`) and V2 TRD (`ScanDhaba V2 TRD Technical Requirements Document.md`). They are the source of truth. If a prompt conflicts with them, follow the TRD and ask the user before deviating.

## 1. Product Overview

ScanDhaba is a QR table-ordering system for local restaurants in India. A QR code sits on each restaurant table. The customer scans it, the restaurant menu opens in the phone browser (no app install), they pick items, place an order, and can pay via UPI now or later at the counter. The restaurant owner manages everything from a very simple admin app (phone-first, desktop-friendly): live table-wise order cards with payment status, menu management, QR code generation, and basic settings. The product will be sold to many restaurants, so it must be multi-tenant from day one (every business table has `restaurant_id`). Extreme simplicity is the top priority: a non-technical shopkeeper must use it with zero training.

## 2. UI Design Source of Truth

The complete Google Stitch UI designs live in two folders at the project root (keep them untouched — never move, rename, edit, or delete anything in them):

- **Customer-side:** `user_ui/` (3 screens: `screen_1_menu`, `screen_2_review_place_order`, `screen_3_order_status_bill_payment`, plus dish photos in `screen_1_menu/images/`).
- **Admin-side:** `admin_ui/` (5 sections × desktop & phone: `login`, `orders`, `menu`, `qr_codes`, `settings`, plus dish photos in `menu_desktop/images/` and `menu_phone/images/`).

Design notes & token summary: `docs/design-notes.md`.

Rules:
- The final UI must look and behave like these designs: same layout, spacing, colours, typography, corner radius, shadows, card structure, icon style, bottom sheets, navigation, and states. Do not invent a different look.
- If a design file conflicts with default brand values, the **design files win** for visual styling.
- Never copy raw exported HTML blindly into pages. Rebuild each screen as clean, reusable React + Tailwind components that visually match the design.
- Always compare the finished UI against the design files before calling a UI module done.

## 3. Tech Stack (fixed — do not change or add alternatives)

- **Framework:** Next.js (App Router, TypeScript, `src/` directory, import alias `@/*`)
- **Styling:** Tailwind CSS, shadcn/ui (add components only as needed)
- **Backend / Data:** Supabase (PostgreSQL, Auth, Realtime, Storage) via `@supabase/supabase-js` and `@supabase/ssr`
- **Validation:** `zod`
- **Hosting (later):** Vercel + Supabase
- **NOT used:** MongoDB, Express, a separate backend server, Prisma, Redux.

## 4. Architecture Rules

- **Customer app is PUBLIC (no login)** and talks only to Next.js route handlers under `/api/public/*`, which use the Supabase service-role key on the server only. The browser never gets direct database access for customers.
- **Admin app** uses Supabase Auth login and the Supabase client with the admin's session (protected by Row Level Security).
- **Money** is always stored and calculated as integer paise (`₹180.50` = `18050`). Never floats. Always format INR via `src/lib/money.ts`.
- **Prices, totals, and payment status** are always computed on the server, never trusted from the browser.
- **Service-role key** (`SUPABASE_SERVICE_ROLE_KEY`) must NEVER be imported into any client component or exposed with a `NEXT_PUBLIC_` prefix. `src/lib/supabase/service.ts` imports `"server-only"`.
- **Customer URL format:** `/r/[slug]?t=[qr_token]` (Menu: `/r/[slug]`, Review: `/r/[slug]/review`, Status & Pay: `/r/[slug]/status`).
- **Admin URLs:** `/admin/login`, `/admin` (Orders), `/admin/menu`, `/admin/qr`, `/admin/settings`.
- **Mobile-first** for both customer (native mobile app feel) and admin (phone-first, desktop-friendly).
- **Fonts & Theme Tokens:** Customer uses `Poppins` (headings/titles) + `Inter` (body/labels) on `#FAFAF9`; Admin uses `Inter` everywhere on `#F9FAFB`. Shared brand orange `#F97316` (`on-primary: #1F2937`), accessible orange text `#C25500`, charcoal `#1F2937`, success `#16A34A`, warning `#F59E0B`, error `#DC2626`, muted `#6B7280`.

## 5. Folder Map

```
src/
  app/
    r/[slug]/
      page.tsx              # Customer Screen 1: Menu
      review/page.tsx       # Customer Screen 2: Review & Place Order
      status/page.tsx       # Customer Screen 3: Status, Bill & Pay
    admin/
      login/page.tsx        # Admin Login
      page.tsx              # Admin Orders (home)
      menu/page.tsx         # Admin Menu Management
      qr/page.tsx           # Admin QR Codes
      settings/page.tsx     # Admin Settings
    api/
      public/               # Public customer route handlers (service-role server-only)
      admin/                # Authenticated admin route handlers
      webhooks/             # Payment gateway webhooks (Phase 3)
    health/page.tsx         # Supabase connection health check
    globals.css             # Tailwind theme tokens & CSS variables
    layout.tsx              # Fonts (Inter, Poppins) & viewport metadata
  components/
    ui/                     # shadcn/ui components
  lib/
    supabase/
      browser.ts            # Browser client (NEXT_PUBLIC_ vars, admin session)
      server.ts             # Server client (cookies via @supabase/ssr, admin session)
      service.ts            # Service-role client (server-only!)
    money.ts                # formatPaise, rupeesToPaise
    status.ts               # Typed status enums & constants
    utils.ts                # shadcn cn() helper
supabase/
  migrations/               # SQL migrations (M2+)
docs/                       # PRD, TRD, design-notes.md (gitignored locally)
user_ui/                    # Customer Stitch designs (gitignored locally, read-only)
admin_ui/                   # Admin Stitch designs (gitignored locally, read-only)
```

## 6. General Rules

- Build small, focused components and keep code simple and readable.
- Do not add unrequested libraries or alternatives.
- Do not build features outside the current module.
- Explain clearly how to test each module when finished.
- Never print, hardcode, or commit secrets or real `.env` values.
- Never modify, move, or delete anything in `docs/` (PRD/TRD), `user_ui/`, or `admin_ui/`.
- Never change an already-applied migration; add a new numbered migration instead.
- Always compare finished UI screens against the design files in `user_ui/` and `admin_ui/` before calling a UI module done.

## Progress log

- M1 Scaffold: done
- M2 Database: done (migrations 001-005 in supabase/migrations, checks in supabase/tests)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
