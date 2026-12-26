# ScanDhaba — Launch & Acceptance Checklist

> **Version 2:** For the complete V2 release verification checklist (V1 regression + F2–F7 + real devices + production verification), use **`docs/v2-release-checklist.md`**. Module M11 (custom cache wrapper) was intentionally skipped.

Use this checklist before handing ScanDhaba to your first real restaurant pilot.

## 1. Core Acceptance Tests (TRD §16 + M10a Extensions)

| Test | How to Test | Pass / Fail |
| --- | --- | --- |
| QR scan speed (< 3s on 4G) | Scan printed Table 1 QR on a mid-range Android over 4G mobile data. Time until menu items render. | [ ] |
| Order appears in admin (< 2s) | Add 2 items and place order. Watch `/admin` on another phone: card appears with right table, items, total, `Unpaid` badge. | [ ] |
| Second order joins same card | Place another order from same table. Confirm it appends to the existing card and total increases accurately. | [ ] |
| Cash payment → Part paid flow | Mark card Paid (Cash). Place 1 more item from same table. Confirm badge changes to `Part paid` with exact balance. | [ ] |
| UPI claim → Confirm flow | Customer taps `Pay ₹X with UPI` → `I have paid`. Admin sees amber verify chip. Tap **Confirm** → both screens show `Paid`. | [ ] |
| UPI claim → Reject flow | Customer taps `I have paid`. Admin taps **Reject**. Customer sees gentle retry message within ~5s and can retry. | [ ] |
| Out-of-stock & price snapshot | Mark dish Out of stock → cannot be ordered (existing cart reconciled). Change price → old orders unchanged, new order uses new price. | [ ] |
| Wrong / old QR token refused | Open `/r/{slug}?t=invalid...` → refused (`INVALID_TABLE`). Regenerate QR in `/admin/qr` → old printed link stops working immediately. | [ ] |
| Accept orders OFF | Toggle **Accept orders** off in Settings. Menu stays visible, banner appears, ordering & add-more buttons disabled. | [ ] |
| Approval mode | Turn **Staff approves new orders first** ON. New order starts `pending_approval`, excluded from bill until approved. | [ ] |
| Multi-tenant isolation (2 restaurants) | Create Restaurant A & B with separate admin logins. Log in as A: confirm zero visibility of B's tables, menu, orders, payments, or storage files. Repeat via direct Supabase query/API with forged IDs. | [ ] |
| Close Table rules & fresh session | Try normal close with unserved/pending/unpaid → blocked with clear reason. Serve + pay → closes cleanly. Customer screen shows Thank You & clears cart. Next scan starts a fresh session. | [ ] |
| Phone & desktop usability | Use `/admin` one-handed on a `390px` phone and on a `1440px` laptop. All tap targets ≥ 48px, no horizontal scroll. | [ ] |
| Rate limiting (write burst) | Run `SMOKE_RATE_TEST=1 npm run smoke` against staging (or tap rapidly >10 times in 10 min). Confirm HTTP `429` + friendly message while cart stays intact. | [ ] |
| Rate limiting (UI polling) | Verify status polling stays smooth under normal use and backs off cleanly on simulated `429` (no flickering or lost data). | [ ] |
| Real-phone tests (Android & iPhone) | Test on: (a) low-end Android Chrome, (b) iPhone Safari, (c) Chrome DevTools **Slow 3G** throttling. Check skeletons, retry buttons, bottom sheets, safe-area inset. | [ ] |
| Real-phone UPI deep link test | Test `Pay ₹X with UPI` on GPay, PhonePe, Paytm (Android) and Safari (iPhone). Verify exact amount opens OR fallback **Copy UPI ID** works cleanly. | [ ] |
| Printed QR test | Print tent cards from production domain (`/admin/qr`). Scan each from ~30 cm distance under dim restaurant lighting and in B&W print. | [ ] |
| Power-cut / internet-loss test | Turn off Wi-Fi on customer phone mid-order → confirm unknown-outcome panel warns not to double order blindly. Turn off Wi-Fi on admin phone briefly, restore → confirm Realtime reconnects and refetches missed orders. | [ ] |
| Staff forgets to close table | Leave a test session open >4 hours (or backdate `opened_at` on staging) → confirm `Open for 4h+` reminder badge appears on admin card. | [ ] |
| Privacy & robots | Visit `/privacy` (readable, clean, mobile-friendly). Visit `/robots.txt` (disallows `/admin`, `/api`, `/r`). Confirm `/admin` & `/r/*` emit `noindex`. | [ ] |

## 2. Running the Smoke Script

```bash
SMOKE_BASE_URL=https://your-production-domain.com \
SMOKE_SLUG=your-restaurant-slug \
SMOKE_TOKEN=your-valid-table-qr-token \
npm run smoke
```

Optional rate-limit burst test (consumes 10–12 hits of that token's 10-minute order budget — **run only on staging or a throwaway test table**):
```bash
SMOKE_BASE_URL=https://your-staging-domain.com \
SMOKE_SLUG=demo-dhaba \
SMOKE_TOKEN=your-test-table-token \
SMOKE_RATE_TEST=1 \
npm run smoke
```

## 3. 2–3 Day Pilot Plan

- **Scope:** Start with **1 friendly restaurant** (10–20 tables). Keep paper bill pads at every station as backup.
- **Who watches:** Founder on-site during peak lunch/dinner rush for Day 1; remote check-in + owner WhatsApp feedback on Days 2–3.
- **What to record:**
  - Time from QR scan to menu visible on customer phones.
  - Any missed order alerts or sleeping-phone incidents.
  - How often `Pay with UPI` opens directly vs. customers using `Copy UPI ID` or counter cash.
  - Any confusion around `Mark Served`, `Confirm/Reject UPI`, or `Close Table`.
  - Any `429 RATE_LIMITED` or server error reports.
- **Stop & roll back to paper if:**
  - Orders fail to reach the kitchen reliably or show wrong totals/bills.
  - Database or Vercel outage lasts > 5 minutes during rush hour.
  - Staff feel overwhelmed or lose track of which tables paid.

## 4. After-Pilot Improvements

- **PWA + Web Push notifications** (alerts even when admin phone screen is off; add-to-home-screen guide for iOS).
- **Payment gateway integration** (Razorpay / Cashfree) with signed webhook verification for automatic `Paid` status.
- **Daily summary & simple reports** (orders count, total revenue, cash vs UPI split).
- **Kitchen / thermal receipt printing** (58mm/80mm Bluetooth or network printers).
- **Admin audit log** (who changed prices, cancelled orders, forced table closes, or confirmed payments).
- **Strict enforcing CSP** after observing `Content-Security-Policy-Report-Only` logs in production.
- **Restaurant switcher** for multi-branch owners linked to multiple `restaurant_members` rows.
- **Performance polish:** consider `revalidate` or CDN edge caching for static menu assets/images if traffic grows sharply, image blur placeholders, and bundle inspection.
- **Self-serve restaurant onboarding** (Phase 3) with automated domain/plan billing.
